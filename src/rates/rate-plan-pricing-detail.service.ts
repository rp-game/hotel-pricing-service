import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RatePlanExtensionService } from '../rate-plan-extension/rate-plan-extension.service';
import { addDaysIso } from '../rate-plan-extension/date-utils';
import { ratePlanPricingDate } from '../rate-plan-extension/template-selector';
import {
  BulkCreateWithSplitRequest,
  BulkCreateWithSplitResponse,
  ConflictPlan,
  ConflictPlanRow,
  DetectConflictsRequest,
  DetectConflictsResponse,
  ListRatePlanPricingRequest,
  ListRatePlanPricingResponse,
  RatePlanPricingItem,
  RatePlanPricingRangeInput,
  SoftDeleteRangeRequest,
  SoftDeleteRangeResponse,
  UpdateRangeRequest,
  UpdateRangeResponse,
  BootstrapFromBaseRateRequest,
  BootstrapFromBaseRateResponse,
} from '@hotel/contracts/pricing';

type Op =
  | { kind: 'trim'; row: RatePlanPricing; newStart: string; newEnd: string }
  | { kind: 'deactivate'; row: RatePlanPricing }
  | { kind: 'splitInsert'; from: RatePlanPricing; newStart: string; newEnd: string };

const emptyPlan = (): ConflictPlan => ({ kept: [], replaced: [], trimmed: [], created: [] });

@Injectable()
export class RatePlanPricingDetailService {
  private readonly logger = new Logger(RatePlanPricingDetailService.name);

  constructor(
    @InjectRepository(RatePlanPricing) private readonly pricingRepo: Repository<RatePlanPricing>,
    @InjectRepository(RatePlan) private readonly ratePlanRepo: Repository<RatePlan>,
    private readonly dataSource: DataSource,
    private readonly extensionService: RatePlanExtensionService,
  ) {}

  async list(req: ListRatePlanPricingRequest): Promise<ListRatePlanPricingResponse> {
    await this.assertPlanOwnership(req.tenantId, req.ratePlanId, req.hotelId);
    const qb = this.pricingRepo
      .createQueryBuilder('p')
      .where('p.tenant_id = :tid', { tid: req.tenantId })
      .andWhere('p.hotel_id = :hid', { hid: req.hotelId })
      .andWhere('p.rate_plan_id = :rpid', { rpid: req.ratePlanId });
    if (req.roomTypeId) qb.andWhere('p.room_type_id = :rtid', { rtid: req.roomTypeId });
    if (req.dateFrom) qb.andWhere('p.end_date >= :df', { df: req.dateFrom });
    if (req.dateTo) qb.andWhere('p.start_date <= :dt', { dt: req.dateTo });
    if (req.activeOnly !== false) qb.andWhere('p.is_active = true');
    if (req.source) qb.andWhere('p.source = :src', { src: req.source });
    qb.orderBy('p.room_type_id', 'ASC').addOrderBy('p.start_date', 'ASC');
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map(toItem), total };
  }

  async detectConflicts(req: DetectConflictsRequest): Promise<DetectConflictsResponse> {
    const plan = await this.assertPlanOwnership(req.tenantId, req.ratePlanId);
    this.validateRanges(plan, req.ranges);
    const accPlan = emptyPlan();
    for (const r of req.ranges) {
      const overlaps = await this.findOverlaps(this.pricingRepo.manager, plan.id, r.roomTypeId, r.startDate, r.endDate, req.excludeRowId);
      const ops = computeOps(r, overlaps);
      mergePlan(accPlan, opsToPlan(r, ops));
    }
    return { plan: accPlan };
  }

  async bulkCreateWithSplit(req: BulkCreateWithSplitRequest): Promise<BulkCreateWithSplitResponse> {
    if (!req.ranges?.length) throw new BadRequestException('ranges required');
    const plan = await this.assertPlanOwnership(req.tenantId, req.ratePlanId, req.hotelId);
    this.validateRanges(plan, req.ranges);

    return this.dataSource.transaction(async (manager) => {
      await this.acquireLock(manager, plan.id);
      const accPlan = emptyPlan();
      const createdItems: RatePlanPricing[] = [];
      for (const r of req.ranges) {
        const overlaps = await this.findOverlaps(manager, plan.id, r.roomTypeId, r.startDate, r.endDate);
        const ops = computeOps(r, overlaps);
        const opsResult = await this.applyOps(manager, ops);
        const newRow = await manager.save(
          manager.create(RatePlanPricing, {
            tenantId: plan.tenantId,
            hotelId: plan.hotelId,
            roomTypeId: r.roomTypeId,
            ratePlanId: plan.id,
            startDate: r.startDate as unknown as Date,
            endDate: r.endDate as unknown as Date,
            basePrice: r.basePrice,
            mondayPrice: r.mondayPrice ?? null,
            tuesdayPrice: r.tuesdayPrice ?? null,
            wednesdayPrice: r.wednesdayPrice ?? null,
            thursdayPrice: r.thursdayPrice ?? null,
            fridayPrice: r.fridayPrice ?? null,
            saturdayPrice: r.saturdayPrice ?? null,
            sundayPrice: r.sundayPrice ?? null,
            occupancyRules: r.occupancyRules ?? null,
            lengthOfStayRules: r.lengthOfStayRules ?? null,
            isActive: true,
            source: 'manual',
          }),
        );
        createdItems.push(newRow);

        const subPlan = opsToPlan(r, ops, opsResult.splitInserts);
        subPlan.created.push({
          id: newRow.id,
          roomTypeId: newRow.roomTypeId,
          startDate: ratePlanPricingDate(newRow.startDate),
          endDate: ratePlanPricingDate(newRow.endDate),
          basePrice: Number(newRow.basePrice),
        });
        mergePlan(accPlan, subPlan);
      }
      return { plan: accPlan, createdItems: createdItems.map(toItem) };
    });
  }

  async updateRange(req: UpdateRangeRequest): Promise<UpdateRangeResponse> {
    return this.dataSource.transaction(async (manager) => {
      const row = await manager.findOne(RatePlanPricing, { where: { id: req.id } });
      if (!row) throw new NotFoundException('Pricing range not found');
      if (row.tenantId !== req.tenantId) throw new ForbiddenException('Tenant mismatch');
      const expectedTs = new Date(req.expectedUpdatedAt).getTime();
      if (Math.abs(expectedTs - row.updatedAt.getTime()) > 1000) {
        throw new ConflictException('Stale update — row was modified by another user');
      }
      const plan = await manager.findOne(RatePlan, { where: { id: row.ratePlanId } });
      if (!plan) throw new NotFoundException('Rate plan not found');

      await this.acquireLock(manager, row.ratePlanId);

      const newStart = req.startDate ?? ratePlanPricingDate(row.startDate);
      const newEnd = req.endDate ?? ratePlanPricingDate(row.endDate);
      this.validateRanges(plan, [{
        roomTypeId: row.roomTypeId,
        startDate: newStart,
        endDate: newEnd,
        basePrice: req.basePrice ?? Number(row.basePrice),
      }]);

      let conflictPlan: ConflictPlan | undefined;
      if (newStart !== ratePlanPricingDate(row.startDate) || newEnd !== ratePlanPricingDate(row.endDate)) {
        const overlaps = await this.findOverlaps(manager, row.ratePlanId, row.roomTypeId, newStart, newEnd, row.id);
        const editRange: RatePlanPricingRangeInput = {
          roomTypeId: row.roomTypeId,
          startDate: newStart,
          endDate: newEnd,
          basePrice: req.basePrice ?? Number(row.basePrice),
        };
        const ops = computeOps(editRange, overlaps);
        const opsResult = await this.applyOps(manager, ops);
        conflictPlan = opsToPlan(editRange, ops, opsResult.splitInserts);
      }

      Object.assign(row, {
        startDate: newStart as unknown as Date,
        endDate: newEnd as unknown as Date,
        basePrice: req.basePrice ?? row.basePrice,
        mondayPrice: req.mondayPrice !== undefined ? req.mondayPrice : row.mondayPrice,
        tuesdayPrice: req.tuesdayPrice !== undefined ? req.tuesdayPrice : row.tuesdayPrice,
        wednesdayPrice: req.wednesdayPrice !== undefined ? req.wednesdayPrice : row.wednesdayPrice,
        thursdayPrice: req.thursdayPrice !== undefined ? req.thursdayPrice : row.thursdayPrice,
        fridayPrice: req.fridayPrice !== undefined ? req.fridayPrice : row.fridayPrice,
        saturdayPrice: req.saturdayPrice !== undefined ? req.saturdayPrice : row.saturdayPrice,
        sundayPrice: req.sundayPrice !== undefined ? req.sundayPrice : row.sundayPrice,
        occupancyRules: req.occupancyRules !== undefined ? req.occupancyRules : row.occupancyRules,
        lengthOfStayRules: req.lengthOfStayRules !== undefined ? req.lengthOfStayRules : row.lengthOfStayRules,
        source: 'manual',
      });
      const saved = await manager.save(row);
      return { item: toItem(saved), plan: conflictPlan };
    });
  }

  async softDelete(req: SoftDeleteRangeRequest): Promise<SoftDeleteRangeResponse> {
    const row = await this.pricingRepo.findOne({ where: { id: req.id } });
    if (!row) throw new NotFoundException('Pricing range not found');
    if (row.tenantId !== req.tenantId) throw new ForbiddenException('Tenant mismatch');
    const expectedTs = new Date(req.expectedUpdatedAt).getTime();
    if (Math.abs(expectedTs - row.updatedAt.getTime()) > 1000) {
      throw new ConflictException('Stale delete — row was modified by another user');
    }
    row.isActive = false;
    await this.pricingRepo.save(row);
    return { success: true };
  }

  async bootstrapFromBaseRate(req: BootstrapFromBaseRateRequest): Promise<BootstrapFromBaseRateResponse> {
    const result = await this.extensionService.bootstrapFromBaseRate({
      tenantId: req.tenantId,
      hotelId: req.hotelId,
      ratePlanId: req.ratePlanId,
      dateFrom: req.dateFrom,
      dateTo: req.dateTo,
      skipRoomsWithPricing: req.skipRoomsWithPricing ?? true,
    });
    return {
      rowsCreated: result.items.length,
      items: result.items.map(toItem),
      skippedRoomTypeIds: result.skippedRoomTypeIds,
    };
  }

  private async assertPlanOwnership(tenantId: string, ratePlanId: string, hotelId?: string): Promise<RatePlan> {
    const plan = await this.ratePlanRepo.findOne({ where: { id: ratePlanId } });
    if (!plan) throw new NotFoundException(`RatePlan ${ratePlanId} not found`);
    if (plan.tenantId !== tenantId) throw new ForbiddenException('Tenant mismatch');
    if (hotelId && plan.hotelId !== hotelId) throw new ForbiddenException('Hotel mismatch');
    return plan;
  }

  private validateRanges(plan: RatePlan, ranges: RatePlanPricingRangeInput[]): void {
    const validFrom = plan.validFrom ? ratePlanPricingDate(plan.validFrom) : null;
    const validTo = plan.validTo ? ratePlanPricingDate(plan.validTo) : null;
    for (const r of ranges) {
      if (!r.startDate || !r.endDate) throw new BadRequestException('startDate/endDate required');
      if (r.startDate > r.endDate) throw new BadRequestException(`Range ${r.startDate}..${r.endDate} invalid`);
      if (validFrom && r.startDate < validFrom) {
        throw new BadRequestException(`Range startDate ${r.startDate} before plan validFrom ${validFrom}`);
      }
      if (validTo && r.endDate > validTo) {
        throw new BadRequestException(`Range endDate ${r.endDate} after plan validTo ${validTo}`);
      }
      if (r.basePrice != null && r.basePrice < 0) throw new BadRequestException('basePrice must be >= 0');
    }
  }

  private async acquireLock(manager: EntityManager, ratePlanId: string): Promise<void> {
    const hashRows: Array<{ h: number }> = await manager.query(`SELECT hashtext($1) AS h`, [ratePlanId]);
    const lockKey = hashRows[0]?.h ?? 0;
    await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);
  }

  private async findOverlaps(
    manager: EntityManager,
    ratePlanId: string,
    roomTypeId: string,
    startDate: string,
    endDate: string,
    excludeId?: string,
  ): Promise<RatePlanPricing[]> {
    const qb = manager
      .getRepository(RatePlanPricing)
      .createQueryBuilder('p')
      .where('p.rate_plan_id = :rpid', { rpid: ratePlanId })
      .andWhere('p.room_type_id = :rtid', { rtid: roomTypeId })
      .andWhere('p.is_active = true')
      .andWhere('p.start_date <= :end', { end: endDate })
      .andWhere('p.end_date >= :start', { start: startDate });
    if (excludeId) qb.andWhere('p.id != :exc', { exc: excludeId });
    return qb.getMany();
  }

  private async applyOps(
    manager: EntityManager,
    ops: Op[],
  ): Promise<{ splitInserts: RatePlanPricing[] }> {
    const splitInserts: RatePlanPricing[] = [];
    for (const op of ops) {
      if (op.kind === 'trim') {
        await manager.update(
          RatePlanPricing,
          { id: op.row.id },
          { startDate: op.newStart as unknown as Date, endDate: op.newEnd as unknown as Date },
        );
      } else if (op.kind === 'deactivate') {
        await manager.update(RatePlanPricing, { id: op.row.id }, { isActive: false });
      } else if (op.kind === 'splitInsert') {
        const src = op.from;
        const inserted = await manager.save(
          manager.create(RatePlanPricing, {
            tenantId: src.tenantId,
            hotelId: src.hotelId,
            roomTypeId: src.roomTypeId,
            ratePlanId: src.ratePlanId,
            startDate: op.newStart as unknown as Date,
            endDate: op.newEnd as unknown as Date,
            basePrice: src.basePrice,
            mondayPrice: src.mondayPrice,
            tuesdayPrice: src.tuesdayPrice,
            wednesdayPrice: src.wednesdayPrice,
            thursdayPrice: src.thursdayPrice,
            fridayPrice: src.fridayPrice,
            saturdayPrice: src.saturdayPrice,
            sundayPrice: src.sundayPrice,
            occupancyRules: src.occupancyRules,
            lengthOfStayRules: src.lengthOfStayRules,
            isActive: true,
            source: src.source,
          }),
        );
        splitInserts.push(inserted);
      }
    }
    return { splitInserts };
  }
}

function toItem(p: RatePlanPricing): RatePlanPricingItem {
  return {
    id: p.id,
    tenantId: p.tenantId,
    hotelId: p.hotelId,
    ratePlanId: p.ratePlanId,
    roomTypeId: p.roomTypeId,
    startDate: ratePlanPricingDate(p.startDate),
    endDate: ratePlanPricingDate(p.endDate),
    basePrice: Number(p.basePrice),
    mondayPrice: p.mondayPrice != null ? Number(p.mondayPrice) : null,
    tuesdayPrice: p.tuesdayPrice != null ? Number(p.tuesdayPrice) : null,
    wednesdayPrice: p.wednesdayPrice != null ? Number(p.wednesdayPrice) : null,
    thursdayPrice: p.thursdayPrice != null ? Number(p.thursdayPrice) : null,
    fridayPrice: p.fridayPrice != null ? Number(p.fridayPrice) : null,
    saturdayPrice: p.saturdayPrice != null ? Number(p.saturdayPrice) : null,
    sundayPrice: p.sundayPrice != null ? Number(p.sundayPrice) : null,
    occupancyRules: p.occupancyRules ?? null,
    lengthOfStayRules: p.lengthOfStayRules ?? null,
    isActive: p.isActive,
    source: p.source as any,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function snapshot(p: RatePlanPricing): ConflictPlanRow {
  return {
    id: p.id,
    roomTypeId: p.roomTypeId,
    startDate: ratePlanPricingDate(p.startDate),
    endDate: ratePlanPricingDate(p.endDate),
    basePrice: Number(p.basePrice),
  };
}

function computeOps(newRange: RatePlanPricingRangeInput, overlaps: RatePlanPricing[]): Op[] {
  const ops: Op[] = [];
  const ns = newRange.startDate;
  const ne = newRange.endDate;
  for (const old of overlaps) {
    const os = ratePlanPricingDate(old.startDate);
    const oe = ratePlanPricingDate(old.endDate);
    if (os < ns && oe > ne) {
      // strictly inside: trim old to left, insert new copy on right
      ops.push({ kind: 'trim', row: old, newStart: os, newEnd: addDaysIso(ns, -1) });
      ops.push({ kind: 'splitInsert', from: old, newStart: addDaysIso(ne, 1), newEnd: oe });
    } else if (os < ns && oe <= ne) {
      // left overlap → trim end
      ops.push({ kind: 'trim', row: old, newStart: os, newEnd: addDaysIso(ns, -1) });
    } else if (oe > ne && os >= ns) {
      // right overlap → trim start
      ops.push({ kind: 'trim', row: old, newStart: addDaysIso(ne, 1), newEnd: oe });
    } else {
      // fully covered
      ops.push({ kind: 'deactivate', row: old });
    }
  }
  return ops;
}

function opsToPlan(_newRange: RatePlanPricingRangeInput, ops: Op[], splitInserts: RatePlanPricing[] = []): ConflictPlan {
  const plan = emptyPlan();
  for (const op of ops) {
    if (op.kind === 'trim') {
      plan.trimmed.push({
        ...snapshot(op.row),
        newStartDate: op.newStart,
        newEndDate: op.newEnd,
      });
    } else if (op.kind === 'deactivate') {
      plan.replaced.push(snapshot(op.row));
    }
  }
  for (const ins of splitInserts) {
    plan.created.push(snapshot(ins));
  }
  return plan;
}

function mergePlan(acc: ConflictPlan, sub: ConflictPlan): void {
  acc.kept.push(...sub.kept);
  acc.replaced.push(...sub.replaced);
  acc.trimmed.push(...sub.trimmed);
  acc.created.push(...sub.created);
}
