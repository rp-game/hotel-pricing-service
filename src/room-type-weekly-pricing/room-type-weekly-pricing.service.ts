import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  BootstrapFromBaseRateRequest as BootstrapWeeklyReq,
  BootstrapFromBaseRateResponse as BootstrapWeeklyResp,
  BulkSetWeekRequest,
  BulkSetWeekResponse,
  ExecuteRepeatRequest,
  ExecuteRepeatResponse,
  ListWeeklyRequest,
  ListWeeklyResponse,
  PreviewRepeatRequest,
  PreviewRepeatResponse,
  PreviewRepeatTarget,
  SoftDeleteWeekRequest,
  SoftDeleteWeekResponse,
  UpsertWeekRequest,
  UpsertWeekResponse,
  WeeklyPricingItem,
  WeeklyPricingSource,
} from '@hotel/contracts/pricing';
import { RoomTypeWeeklyPricing } from '../database/entities/room-type-weekly-pricing.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { addDaysIso, isoDow, mondayOfWeekIso } from '../rate-plan-extension/date-utils';

const VALID_DOW = new Set(['1', '2', '3', '4', '5', '6', '7']);

@Injectable()
export class RoomTypeWeeklyPricingService {
  private readonly logger = new Logger(RoomTypeWeeklyPricingService.name);

  constructor(
    @InjectRepository(RoomTypeWeeklyPricing)
    private readonly weeklyRepo: Repository<RoomTypeWeeklyPricing>,
    @InjectRepository(RoomTypeBaseRate)
    private readonly baseRateRepo: Repository<RoomTypeBaseRate>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── List ──────────────────────────────────────────────────────────────

  async listWeeks(req: ListWeeklyRequest): Promise<ListWeeklyResponse> {
    if (!req.dateFrom || !req.dateTo) throw new BadRequestException('dateFrom/dateTo required');
    if (req.dateFrom > req.dateTo) throw new BadRequestException('dateFrom > dateTo');
    const fromMon = mondayOfWeekIso(req.dateFrom);
    const toMon = mondayOfWeekIso(req.dateTo);
    const rows = await this.weeklyRepo.find({
      where: {
        tenantId: req.tenantId,
        hotelId: req.hotelId,
        roomTypeId: req.roomTypeId,
        isActive: true,
      },
      order: { startDate: 'ASC' },
    });
    const filtered = rows.filter((r) => r.startDate >= fromMon && r.startDate <= toMon);
    return { items: filtered.map(toItem) };
  }

  // ─── Upsert week ───────────────────────────────────────────────────────

  async upsertWeek(req: UpsertWeekRequest): Promise<UpsertWeekResponse> {
    this.assertMonday(req.startDate);
    this.assertOverrides(req.overrides);
    if (req.price == null || req.price < 0) throw new BadRequestException('price must be >= 0');

    return this.dataSource.transaction(async (manager) => {
      await this.acquireLock(manager, req.hotelId, req.roomTypeId);

      const existing = await manager.findOne(RoomTypeWeeklyPricing, {
        where: {
          tenantId: req.tenantId,
          hotelId: req.hotelId,
          roomTypeId: req.roomTypeId,
          startDate: req.startDate,
          isActive: true,
        },
      });

      if (existing) {
        if (req.expectedUpdatedAt) {
          const expectedTs = new Date(req.expectedUpdatedAt).getTime();
          if (Math.abs(expectedTs - existing.updatedAt.getTime()) > 1000) {
            throw new ConflictException('Stale update — row was modified by another user');
          }
        }
        existing.price = String(req.price);
        existing.overrides = (req.overrides as Record<string, number> | null) ?? null;
        existing.source = WeeklyPricingSource.MANUAL;
        existing.updatedBy = req.updatedBy ?? existing.updatedBy ?? null;
        const saved = await manager.save(existing);
        return { item: toItem(saved) };
      }

      const created = manager.create(RoomTypeWeeklyPricing, {
        tenantId: req.tenantId,
        hotelId: req.hotelId,
        roomTypeId: req.roomTypeId,
        startDate: req.startDate,
        price: String(req.price),
        overrides: (req.overrides as Record<string, number> | null) ?? null,
        currency: 'VND',
        source: WeeklyPricingSource.MANUAL,
        isActive: true,
        createdBy: req.updatedBy ?? null,
        updatedBy: req.updatedBy ?? null,
      });
      const saved = await manager.save(created);
      return { item: toItem(saved) };
    });
  }

  // ─── Preview repeat ────────────────────────────────────────────────────

  async previewRepeat(req: PreviewRepeatRequest): Promise<PreviewRepeatResponse> {
    this.assertMonday(req.sourceWeekStart);
    if (req.weeksToCopy < 1 || req.weeksToCopy > 104) {
      throw new BadRequestException('weeksToCopy must be 1..104');
    }
    const source = await this.weeklyRepo.findOne({
      where: {
        tenantId: req.tenantId,
        hotelId: req.hotelId,
        roomTypeId: req.roomTypeId,
        startDate: req.sourceWeekStart,
        isActive: true,
      },
    });
    if (!source) throw new NotFoundException('Source week not found');

    const targetWeekStarts: string[] = [];
    for (let i = 1; i <= req.weeksToCopy; i++) {
      targetWeekStarts.push(addDaysIso(req.sourceWeekStart, i * 7));
    }
    const existing = await this.weeklyRepo.find({
      where: {
        tenantId: req.tenantId,
        hotelId: req.hotelId,
        roomTypeId: req.roomTypeId,
        startDate: In(targetWeekStarts),
        isActive: true,
      },
    });
    const existMap = new Map(existing.map((r) => [r.startDate, r]));
    const targets: PreviewRepeatTarget[] = targetWeekStarts.map((ws) => {
      const e = existMap.get(ws);
      return {
        weekStart: ws,
        exists: !!e,
        hasOverrides: !!e?.overrides && Object.keys(e.overrides).length > 0,
        currentPrice: e ? Number(e.price) : null,
      };
    });
    return { source: toItem(source), targets };
  }

  // ─── Execute repeat ────────────────────────────────────────────────────

  async executeRepeat(req: ExecuteRepeatRequest): Promise<ExecuteRepeatResponse> {
    this.assertMonday(req.sourceWeekStart);
    if (req.weeksToCopy < 1 || req.weeksToCopy > 104) {
      throw new BadRequestException('weeksToCopy must be 1..104');
    }
    return this.dataSource.transaction(async (manager) => {
      await this.acquireLock(manager, req.hotelId, req.roomTypeId);

      const source = await manager.findOne(RoomTypeWeeklyPricing, {
        where: {
          tenantId: req.tenantId,
          hotelId: req.hotelId,
          roomTypeId: req.roomTypeId,
          startDate: req.sourceWeekStart,
          isActive: true,
        },
      });
      if (!source) throw new NotFoundException('Source week not found');

      const targetStarts: string[] = [];
      for (let i = 1; i <= req.weeksToCopy; i++) {
        targetStarts.push(addDaysIso(req.sourceWeekStart, i * 7));
      }
      const existing = await manager.find(RoomTypeWeeklyPricing, {
        where: {
          tenantId: req.tenantId,
          hotelId: req.hotelId,
          roomTypeId: req.roomTypeId,
          startDate: In(targetStarts),
          isActive: true,
        },
      });
      const existMap = new Map(existing.map((r) => [r.startDate, r]));

      let created = 0;
      let overwritten = 0;
      let skipped = 0;

      for (const ws of targetStarts) {
        const decision = req.decisions[ws] ?? 'skip';
        const found = existMap.get(ws);
        if (found) {
          if (decision === 'overwrite') {
            found.price = source.price;
            found.overrides = source.overrides;
            found.source = WeeklyPricingSource.MANUAL;
            found.updatedBy = req.updatedBy ?? found.updatedBy ?? null;
            await manager.save(found);
            overwritten++;
          } else {
            skipped++;
          }
        } else {
          await manager.save(
            manager.create(RoomTypeWeeklyPricing, {
              tenantId: source.tenantId,
              hotelId: source.hotelId,
              roomTypeId: source.roomTypeId,
              startDate: ws,
              price: source.price,
              overrides: source.overrides,
              currency: source.currency,
              source: WeeklyPricingSource.MANUAL,
              isActive: true,
              createdBy: req.updatedBy ?? null,
              updatedBy: req.updatedBy ?? null,
            }),
          );
          created++;
        }
      }
      return { created, overwritten, skipped };
    });
  }

  // ─── Soft delete ───────────────────────────────────────────────────────

  async softDelete(req: SoftDeleteWeekRequest): Promise<SoftDeleteWeekResponse> {
    const row = await this.weeklyRepo.findOne({ where: { id: req.id } });
    if (!row) throw new NotFoundException('Weekly row not found');
    if (row.tenantId !== req.tenantId) throw new ForbiddenException('Tenant mismatch');
    const expectedTs = new Date(req.expectedUpdatedAt).getTime();
    if (Math.abs(expectedTs - row.updatedAt.getTime()) > 1000) {
      throw new ConflictException('Stale delete — row was modified by another user');
    }
    row.isActive = false;
    await this.weeklyRepo.save(row);
    return { success: true };
  }

  // ─── Bulk set 1 week × N rooms ─────────────────────────────────────────

  async bulkSetWeek(req: BulkSetWeekRequest): Promise<BulkSetWeekResponse> {
    this.assertMonday(req.startDate);
    if (!req.rooms?.length) throw new BadRequestException('rooms required');
    for (const r of req.rooms) {
      if (r.price == null || r.price < 0) {
        throw new BadRequestException(`room ${r.roomTypeId}: price must be >= 0`);
      }
      this.assertOverrides(r.overrides);
    }

    return this.dataSource.transaction(async (manager) => {
      let upserted = 0;
      for (const r of req.rooms) {
        await this.acquireLock(manager, req.hotelId, r.roomTypeId);
        const existing = await manager.findOne(RoomTypeWeeklyPricing, {
          where: {
            tenantId: req.tenantId,
            hotelId: req.hotelId,
            roomTypeId: r.roomTypeId,
            startDate: req.startDate,
            isActive: true,
          },
        });
        if (existing) {
          existing.price = String(r.price);
          existing.overrides = (r.overrides as Record<string, number> | null) ?? null;
          existing.source = WeeklyPricingSource.MANUAL;
          existing.updatedBy = req.updatedBy ?? existing.updatedBy ?? null;
          await manager.save(existing);
        } else {
          await manager.save(
            manager.create(RoomTypeWeeklyPricing, {
              tenantId: req.tenantId,
              hotelId: req.hotelId,
              roomTypeId: r.roomTypeId,
              startDate: req.startDate,
              price: String(r.price),
              overrides: (r.overrides as Record<string, number> | null) ?? null,
              currency: 'VND',
              source: WeeklyPricingSource.MANUAL,
              isActive: true,
              createdBy: req.updatedBy ?? null,
              updatedBy: req.updatedBy ?? null,
            }),
          );
        }
        upserted++;
      }
      return { upserted };
    });
  }

  // ─── Bootstrap from base_rate ──────────────────────────────────────────

  async bootstrapFromBaseRate(req: BootstrapWeeklyReq): Promise<BootstrapWeeklyResp> {
    const weeksForward = req.weeksForward ?? 52;
    const skipExisting = req.skipExistingWeeks ?? true;
    if (weeksForward < 1 || weeksForward > 208) {
      throw new BadRequestException('weeksForward must be 1..208');
    }

    const baseRates = await this.baseRateRepo.find({
      where: { tenantId: req.tenantId, hotelId: req.hotelId, isActive: true },
    });
    if (!baseRates.length) {
      return { created: 0, skippedRooms: [] };
    }

    const todayMon = mondayOfWeekIso(new Date().toISOString().slice(0, 10));
    const weekStarts: string[] = [];
    for (let i = 0; i < weeksForward; i++) {
      weekStarts.push(addDaysIso(todayMon, i * 7));
    }

    let created = 0;
    const skippedRooms: string[] = [];

    return this.dataSource.transaction(async (manager) => {
      for (const br of baseRates) {
        if (br.baseRate == null || Number(br.baseRate) <= 0) {
          skippedRooms.push(br.roomTypeId);
          continue;
        }
        await this.acquireLock(manager, req.hotelId, br.roomTypeId);

        const existing = await manager.find(RoomTypeWeeklyPricing, {
          where: {
            tenantId: req.tenantId,
            hotelId: req.hotelId,
            roomTypeId: br.roomTypeId,
            startDate: In(weekStarts),
            isActive: true,
          },
        });
        const existSet = new Set(existing.map((r) => r.startDate));

        for (const ws of weekStarts) {
          if (skipExisting && existSet.has(ws)) continue;
          if (existSet.has(ws)) continue; // already covered
          await manager.save(
            manager.create(RoomTypeWeeklyPricing, {
              tenantId: req.tenantId,
              hotelId: req.hotelId,
              roomTypeId: br.roomTypeId,
              startDate: ws,
              price: String(br.baseRate),
              overrides: null,
              currency: 'VND',
              source: WeeklyPricingSource.CRON,
              isActive: true,
              createdBy: req.updatedBy ?? null,
              updatedBy: req.updatedBy ?? null,
            }),
          );
          created++;
        }
      }
      return { created, skippedRooms };
    });
  }

  // ─── Engine lookup (used by rates.service + channel-pricing) ───────────

  /**
   * Resolve price for date D from weekly layer. Returns null if no row covers D.
   * Engine: overrides[isoDow(D)] ?? price.
   */
  async lookupPriceForDate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    dateIso: string,
  ): Promise<number | null> {
    const monday = mondayOfWeekIso(dateIso);
    const row = await this.weeklyRepo.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        startDate: monday,
        isActive: true,
      },
    });
    if (!row) return null;
    const dow = String(isoDow(dateIso));
    const ov = row.overrides?.[dow];
    if (ov != null) return Number(ov);
    return Number(row.price);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────

  private assertMonday(iso: string): void {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      throw new BadRequestException(`startDate must be YYYY-MM-DD: ${iso}`);
    }
    if (isoDow(iso) !== 1) {
      throw new BadRequestException(`startDate must be Monday (ISO DOW=1): ${iso}`);
    }
  }

  private assertOverrides(ov: Partial<Record<string, number>> | null | undefined): void {
    if (ov == null) return;
    for (const [k, v] of Object.entries(ov)) {
      if (!VALID_DOW.has(k)) throw new BadRequestException(`override key invalid: ${k} (must be "1".."7")`);
      if (v == null || v < 0) throw new BadRequestException(`override[${k}] must be >= 0`);
    }
  }

  private async acquireLock(manager: EntityManager, hotelId: string, roomTypeId: string): Promise<void> {
    const rows: Array<{ h: number }> = await manager.query(
      `SELECT hashtext($1) AS h`,
      [`${hotelId}|${roomTypeId}`],
    );
    const lockKey = rows[0]?.h ?? 0;
    await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);
  }
}

function toItem(r: RoomTypeWeeklyPricing): WeeklyPricingItem {
  return {
    id: r.id,
    tenantId: r.tenantId,
    hotelId: r.hotelId,
    roomTypeId: r.roomTypeId,
    startDate: r.startDate,
    price: Number(r.price),
    overrides: (r.overrides as any) ?? null,
    currency: r.currency,
    source: r.source as WeeklyPricingSource,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    createdBy: r.createdBy ?? null,
    updatedBy: r.updatedBy ?? null,
  };
}
