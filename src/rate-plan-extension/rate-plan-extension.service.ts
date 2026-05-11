import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, DataSource } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { RatePlan } from '../database/entities/rate-plan.entity';
// Legacy rate_plan_pricing layer dropped; surrogate type lets old methods compile.
type RatePlanPricing = any;
const RatePlanPricing: any = class {};
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { RoomTypeWeeklyPricing } from '../database/entities/room-type-weekly-pricing.entity';
import { RatePlanExtensionRun } from '../database/entities/rate-plan-extension-run.entity';
import { RatePlanExtensionLog } from '../database/entities/rate-plan-extension-log.entity';
import {
  selectTemplatePerRoom,
  getRoomTypesForPlan,
  findLatestEndDate,
  ratePlanPricingDate,
} from './template-selector';
import {
  todayIctIso,
  addDaysIso,
  diffDays,
  minIso,
  maxIso,
  subtractBlackouts,
  formatDateLabel,
  mondayOfWeekIso,
} from './date-utils';

const HORIZON_DAYS = 365;
const UNDO_TTL_HOURS = 24;
const BATCH_SIZE = 50;
const BATCH_SLEEP_MS = 200;
const RATE_LIMIT_SECONDS = 10;

type ExtendStatus =
  | 'SUCCESS'
  | 'PARTIAL'
  | 'FAILED'
  | 'UNDONE'
  | 'SKIPPED_PLAN_INACTIVE'
  | 'SKIPPED_DERIVED'
  | 'SKIPPED_NOT_YET_VALID'
  | 'SKIPPED_EXPIRED'
  | 'SKIPPED_NO_ACTIVE_TEMPLATE'
  | 'SKIPPED_ALREADY_COVERED';

@Injectable()
export class RatePlanExtensionService {
  private readonly logger = new Logger(RatePlanExtensionService.name);
  // pricingRepo: stub replacing dropped rate_plan_pricing repository — legacy methods are dead code.
  private readonly pricingRepo: any = {
    find: async () => [],
    findOne: async () => null,
    save: async (x: any) => x,
    create: (x: any) => x,
    update: async () => null,
    remove: async () => null,
    createQueryBuilder: () => ({
      select: () => ({
        addSelect: () => ({
          where: () => ({
            andWhere: () => ({ orderBy: () => ({ getRawMany: async () => [] }) }),
          }),
        }),
      }),
    }),
    manager: null,
  };

  constructor(
    @InjectRepository(RatePlan) private readonly ratePlanRepo: Repository<RatePlan>,
    @InjectRepository(RoomTypeBaseRate) private readonly baseRateRepo: Repository<RoomTypeBaseRate>,
    @InjectRepository(RoomTypeWeeklyPricing) private readonly weeklyRepo: Repository<RoomTypeWeeklyPricing>,
    @InjectRepository(RatePlanExtensionRun) private readonly runRepo: Repository<RatePlanExtensionRun>,
    @InjectRepository(RatePlanExtensionLog) private readonly logRepo: Repository<RatePlanExtensionLog>,
    private readonly dataSource: DataSource,
    @Inject('INVENTORY_SERVICE') private readonly inventoryClient: ClientProxy,
  ) {}

  /**
   * Manual extend single plan. Throws on hard error (caller surfaces to user).
   */
  async extendManual(opts: {
    tenantId: string;
    ratePlanId: string;
    performedBy?: string;
    performedByName?: string;
    reason?: string;
  }): Promise<RatePlanExtensionLog> {
    await this.checkRateLimit(opts.ratePlanId, opts.performedBy);
    const run = await this.runRepo.save(
      this.runRepo.create({
        source: 'MANUAL',
        status: 'RUNNING',
        totalPlans: 1,
        triggerNote: opts.reason ?? null,
        startedAt: new Date(),
      }),
    );
    let log: RatePlanExtensionLog;
    try {
      log = await this.extendOne({
        runId: run.id,
        ratePlanId: opts.ratePlanId,
        tenantId: opts.tenantId,
        source: 'MANUAL',
        performedBy: opts.performedBy,
        performedByName: opts.performedByName,
        reason: opts.reason,
      });
      await this.runRepo.update(run.id, {
        status: log.status === 'SUCCESS' ? 'COMPLETED' : log.status === 'FAILED' ? 'FAILED' : 'COMPLETED',
        successCount: log.status === 'SUCCESS' ? 1 : 0,
        skippedCount: log.status.startsWith('SKIPPED_') ? 1 : 0,
        failedCount: log.status === 'FAILED' ? 1 : 0,
        completedAt: new Date(),
      });
    } catch (err) {
      await this.runRepo.update(run.id, {
        status: 'FAILED',
        completedAt: new Date(),
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
    return log;
  }

  /**
   * Daily cron entry point — Layer 1a (room_type_weekly_pricing).
   * Per (hotel × roomType) with active base_rate: ensure weekly rows cover [todayMon .. todayMon + 365].
   * Missing weeks: clone the closest non-manual existing row (or the closest manual if only manuals exist),
   * fall back to base_rate. Manual rows are never overwritten.
   * Hotels with 0 base_rate rows are skipped (user must trigger bootstrap manually).
   */
  async extendAll(triggerNote = 'scheduled'): Promise<RatePlanExtensionRun> {
    const run = await this.runRepo.save(
      this.runRepo.create({
        source: 'CRON',
        status: 'RUNNING',
        triggerNote,
        startedAt: new Date(),
      }),
    );

    const baseRates = await this.baseRateRepo.find({ where: { isActive: true } });
    const groups = new Map<string, RoomTypeBaseRate[]>();
    for (const br of baseRates) {
      const key = `${br.tenantId}|${br.hotelId}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(br);
    }

    const todayMon = mondayOfWeekIso(todayIctIso());
    const weeksForward = Math.ceil(HORIZON_DAYS / 7);
    const targetWeekStarts: string[] = [];
    for (let i = 0; i < weeksForward; i++) targetWeekStarts.push(addDaysIso(todayMon, i * 7));

    let success = 0;
    let skipped = 0;
    let failed = 0;
    let totalCreated = 0;

    const hotels = Array.from(groups.entries());
    for (let i = 0; i < hotels.length; i += BATCH_SIZE) {
      const batch = hotels.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(([key, rooms]) => {
          const [tenantId, hotelId] = key.split('|');
          return this.extendWeeklyForHotel(tenantId, hotelId, rooms, targetWeekStarts);
        }),
      );
      for (const r of results) {
        if (r.status === 'rejected') {
          failed++;
          continue;
        }
        totalCreated += r.value.created;
        if (r.value.created > 0) success++;
        else skipped++;
      }
      if (i + BATCH_SIZE < hotels.length) {
        await new Promise((res) => setTimeout(res, BATCH_SLEEP_MS));
      }
    }

    const failureRate = hotels.length > 0 ? failed / hotels.length : 0;
    const finalStatus: 'COMPLETED' | 'PARTIAL' | 'FAILED' =
      failed === 0 ? 'COMPLETED' : failureRate > 0.1 ? 'FAILED' : 'PARTIAL';
    await this.runRepo.update(run.id, {
      status: finalStatus,
      totalPlans: hotels.length,
      successCount: success,
      skippedCount: skipped,
      failedCount: failed,
      completedAt: new Date(),
      triggerNote: `${triggerNote} weekly_created=${totalCreated}`,
    });
    return (await this.runRepo.findOne({ where: { id: run.id } }))!;
  }

  /**
   * Extend weekly rows for one (tenant × hotel) across all of its rooms with active base_rate.
   * Skip hotel if 0 rooms have base_rate. Within each room: skip weeks already present (manual or cron),
   * clone source preference: latest non-manual ≤ targetWeek → latest non-manual any → latest manual → base_rate.
   */
  private async extendWeeklyForHotel(
    tenantId: string,
    hotelId: string,
    rooms: RoomTypeBaseRate[],
    targetWeekStarts: string[],
  ): Promise<{ created: number }> {
    if (rooms.length === 0) return { created: 0 };
    return this.dataSource.transaction(async (manager) => {
      const hashRows: Array<{ h: number }> = await manager.query(
        `SELECT hashtext($1) AS h`,
        [`${hotelId}`],
      );
      const lockKey = hashRows[0]?.h ?? 0;
      await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);

      let created = 0;
      for (const br of rooms) {
        if (br.baseRate == null || Number(br.baseRate) <= 0) continue;
        const existing = await manager.find(RoomTypeWeeklyPricing, {
          where: {
            tenantId,
            hotelId,
            roomTypeId: br.roomTypeId,
            isActive: true,
          },
          order: { startDate: 'ASC' },
        });
        const existingByWeek = new Map(existing.map((r) => [r.startDate, r]));

        // Pre-compute clone source preference list (sorted by recency).
        const nonManual = existing.filter((e) => e.source !== 'manual');
        const manual = existing.filter((e) => e.source === 'manual');

        for (const ws of targetWeekStarts) {
          if (existingByWeek.has(ws)) continue; // never overwrite (covers manual + cron)
          // Pick clone source: latest non-manual ≤ ws → latest non-manual → latest manual → base_rate.
          let sourceRow: RoomTypeWeeklyPricing | undefined =
            [...nonManual].reverse().find((r) => r.startDate <= ws) ??
            nonManual[nonManual.length - 1] ??
            manual[manual.length - 1];

          const price = sourceRow ? sourceRow.price : String(br.baseRate);
          const overrides = sourceRow ? sourceRow.overrides : null;
          const currency = sourceRow?.currency ?? br.currency ?? 'VND';
          try {
            const inserted = await manager.save(
              manager.create(RoomTypeWeeklyPricing, {
                tenantId,
                hotelId,
                roomTypeId: br.roomTypeId,
                startDate: ws,
                price,
                overrides,
                currency,
                source: 'cron',
                isActive: true,
              }),
            );
            existing.push(inserted);
            existingByWeek.set(ws, inserted);
            nonManual.push(inserted);
            created++;
          } catch (e: any) {
            if (e?.code === '23505') continue;
            throw e;
          }
        }
      }
      return { created };
    });
  }

  /**
   * Core per-plan logic. Errors are caught and persisted as FAILED log entries.
   */
  async extendOne(opts: {
    runId: string;
    ratePlanId: string;
    tenantId: string;
    source: 'CRON' | 'MANUAL';
    performedBy?: string;
    performedByName?: string;
    reason?: string;
  }): Promise<RatePlanExtensionLog> {
    return this.dataSource.transaction(async (manager) => {
      // Advisory lock keyed by ratePlanId hash — serializes concurrent extends per plan.
      const hashRows: Array<{ h: number }> = await manager.query(
        `SELECT hashtext($1) AS h`,
        [opts.ratePlanId],
      );
      const lockKey = hashRows[0]?.h ?? 0;
      await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);

      const ratePlan = await manager.findOne(RatePlan, { where: { id: opts.ratePlanId } });
      if (!ratePlan) throw new NotFoundException(`RatePlan ${opts.ratePlanId} not found`);
      if (ratePlan.tenantId !== opts.tenantId) {
        throw new ForbiddenException('Tenant mismatch');
      }

      const baseLog = {
        runId: opts.runId,
        tenantId: ratePlan.tenantId,
        hotelId: ratePlan.hotelId,
        ratePlanId: ratePlan.id,
        ratePlanCode: ratePlan.name,
        source: opts.source,
        performedBy: opts.performedBy ?? null,
        performedByName: opts.performedByName ?? null,
        reason: opts.reason ?? null,
        startedAt: new Date(),
        createdPricingIds: [] as string[],
        rowsCreated: 0,
      };

      const skip = (status: ExtendStatus, msg?: string) =>
        manager.save(
          manager.create(RatePlanExtensionLog, {
            ...baseLog,
            status,
            errorMessage: msg ?? null,
            completedAt: new Date(),
          }),
        );

      if (!ratePlan.isActive) return skip('SKIPPED_PLAN_INACTIVE');
      if (ratePlan.type === 'DERIVED') return skip('SKIPPED_DERIVED');

      const today = todayIctIso();
      if (ratePlan.validTo && ratePlan.validTo < today) return skip('SKIPPED_EXPIRED');

      const horizonEnd = addDaysIso(today, HORIZON_DAYS);
      const targetEnd = ratePlan.validTo ? minIso(horizonEnd, ratePlan.validTo) : horizonEnd;

      const existingRoomTypes = await getRoomTypesForPlan(this.pricingRepo, ratePlan.id);
      const baseRates = await this.baseRateRepo.find({
        where: { tenantId: ratePlan.tenantId, hotelId: ratePlan.hotelId, isActive: true },
      });
      const baseRateByRoom = new Map(baseRates.map((b) => [b.roomTypeId, b]));

      // Union: rooms with existing pricing + rooms with base rate (covers bootstrap case for new plans).
      const roomTypeSet = new Set<string>([...existingRoomTypes, ...baseRateByRoom.keys()]);
      if (roomTypeSet.size === 0) return skip('SKIPPED_NO_ACTIVE_TEMPLATE');

      const createdIds: string[] = [];
      let earliestStart: string | null = null;
      let latestEnd: string | null = null;
      let templateLabel: string | null = null;
      let templateSnapshot: Record<string, any> | null = null;
      let templatePricingId: string | null = null;
      const roomFailures: string[] = [];
      const roomErrors: Record<string, string> = {};

      for (const roomTypeId of roomTypeSet) {
        try {
          const template = await selectTemplatePerRoom(
            manager.getRepository(RatePlanPricing) as Repository<RatePlanPricing>,
            ratePlan.id,
            roomTypeId,
          );
          const latest = await findLatestEndDate(
            manager.getRepository(RatePlanPricing) as Repository<RatePlanPricing>,
            ratePlan.id,
            roomTypeId,
          );

          // Bootstrap from RoomTypeBaseRate if no existing pricing for this room type.
          // Used when rate plan is brand-new OR room type was added after plan creation.
          let start: string;
          let basePrice: number;
          let weekdayPrice: number | null = null;
          let weekendPrice: number | null = null;
          let occupancyRules: any = null;
          let lengthOfStayRules: any = null;
          let templateRef: { id: string; startDate: any; endDate: any } | null = null;

          if (!template || !latest) {
            const baseRate = baseRateByRoom.get(roomTypeId);
            if (!baseRate) continue; // truly nothing to seed from
            start = ratePlan.validFrom ? maxIso(today, ratePlan.validFrom) : today;
            basePrice = Number(baseRate.baseRate);
            if (baseRate.useWeekdayWeekend) {
              weekdayPrice = baseRate.weekdayRate != null ? Number(baseRate.weekdayRate) : null;
              weekendPrice = baseRate.weekendRate != null ? Number(baseRate.weekendRate) : null;
            }
          } else {
            const latestIso = ratePlanPricingDate(latest);
            start = addDaysIso(latestIso, 1);
            if (ratePlan.validFrom) start = maxIso(start, ratePlan.validFrom);
            basePrice = Number(template.basePrice);
            occupancyRules = template.occupancyRules;
            lengthOfStayRules = template.lengthOfStayRules;
            templateRef = {
              id: template.id,
              startDate: ratePlanPricingDate(template.startDate),
              endDate: ratePlanPricingDate(template.endDate),
            };
          }

          if (ratePlan.validFrom && ratePlan.validFrom > targetEnd) continue;
          if (start > targetEnd) continue;

          const segments = subtractBlackouts(start, targetEnd, ratePlan.blackoutPeriods ?? []);
          for (const seg of segments) {
            const row = manager.create(RatePlanPricing, {
              tenantId: ratePlan.tenantId,
              hotelId: ratePlan.hotelId,
              roomTypeId,
              ratePlanId: ratePlan.id,
              startDate: seg.start as unknown as Date,
              endDate: seg.end as unknown as Date,
              basePrice,
              mondayPrice: template?.mondayPrice ?? weekdayPrice,
              tuesdayPrice: template?.tuesdayPrice ?? weekdayPrice,
              wednesdayPrice: template?.wednesdayPrice ?? weekdayPrice,
              thursdayPrice: template?.thursdayPrice ?? weekdayPrice,
              fridayPrice: template?.fridayPrice ?? weekendPrice,
              saturdayPrice: template?.saturdayPrice ?? weekendPrice,
              sundayPrice: template?.sundayPrice ?? weekendPrice,
              occupancyRules,
              lengthOfStayRules,
              isActive: true,
            });
            try {
              const saved: any = await manager.save(row);
              createdIds.push(saved.id);
              earliestStart = earliestStart ? minIso(earliestStart, seg.start) : seg.start;
              latestEnd = latestEnd ? maxIso(latestEnd, seg.end) : seg.end;
              if (!templatePricingId) {
                if (templateRef) {
                  templatePricingId = templateRef.id;
                  templateLabel = `${formatDateLabel(templateRef.startDate)} – ${formatDateLabel(templateRef.endDate)}`;
                } else {
                  templateLabel = `Bootstrap from base rate`;
                }
                templateSnapshot = {
                  basePrice,
                  weekdayPrice,
                  weekendPrice,
                  source: templateRef ? 'longest-active-range' : 'room_type_base_rate',
                };
              }
            } catch (e: any) {
              if (e?.code === '23505') {
                continue;
              }
              throw e;
            }
          }
        } catch (err: any) {
          const msg = err?.detail ?? err?.message ?? String(err);
          this.logger.warn(`extendOne room ${roomTypeId} failed: ${msg}`, err?.stack);
          roomFailures.push(roomTypeId);
          roomErrors[roomTypeId] = msg;
        }
      }

      let status: ExtendStatus;
      if (createdIds.length === 0 && roomFailures.length === 0) {
        status = 'SKIPPED_ALREADY_COVERED';
      } else if (roomFailures.length > 0 && createdIds.length === 0) {
        status = 'FAILED';
      } else if (roomFailures.length > 0) {
        status = 'PARTIAL';
      } else {
        status = 'SUCCESS';
      }

      const undoExpiresAt =
        status === 'SUCCESS' || status === 'PARTIAL'
          ? new Date(Date.now() + UNDO_TTL_HOURS * 3600_000)
          : null;

      return manager.save(
        manager.create(RatePlanExtensionLog, {
          ...baseLog,
          status,
          templatePricingId,
          templateLabel,
          templateSnapshot,
          createdPricingIds: createdIds,
          extendedFrom: earliestStart,
          extendedTo: latestEnd,
          rowsCreated: createdIds.length,
          undoExpiresAt,
          errorMessage:
            roomFailures.length > 0
              ? Object.entries(roomErrors)
                  .map(([rid, m]) => `${rid}: ${m}`)
                  .join(' | ')
              : null,
          completedAt: new Date(),
        }),
      );
    });
  }

  /**
   * Bootstrap pricing rows for an empty rate plan from RoomTypeBaseRate.
   * Used by Phase B manual setup. Sets source='manual'. Skips rooms already covered if requested.
   */
  async bootstrapFromBaseRate(opts: {
    tenantId: string;
    hotelId: string;
    ratePlanId: string;
    dateFrom: string;
    dateTo: string;
    skipRoomsWithPricing?: boolean;
  }): Promise<{ items: RatePlanPricing[]; skippedRoomTypeIds: string[] }> {
    return this.dataSource.transaction(async (manager) => {
      const hashRows: Array<{ h: number }> = await manager.query(`SELECT hashtext($1) AS h`, [opts.ratePlanId]);
      const lockKey = hashRows[0]?.h ?? 0;
      await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);

      const ratePlan = await manager.findOne(RatePlan, { where: { id: opts.ratePlanId } });
      if (!ratePlan) throw new NotFoundException(`RatePlan ${opts.ratePlanId} not found`);
      if (ratePlan.tenantId !== opts.tenantId) throw new ForbiddenException('Tenant mismatch');
      if (ratePlan.hotelId !== opts.hotelId) throw new ForbiddenException('Hotel mismatch');
      if (ratePlan.type === 'DERIVED') throw new BadRequestException('Cannot bootstrap DERIVED plan');

      const validFrom = ratePlan.validFrom ? ratePlanPricingDate(ratePlan.validFrom) : null;
      const validTo = ratePlan.validTo ? ratePlanPricingDate(ratePlan.validTo) : null;
      let dateFrom = opts.dateFrom;
      let dateTo = opts.dateTo;
      if (validFrom) dateFrom = maxIso(dateFrom, validFrom);
      if (validTo) dateTo = minIso(dateTo, validTo);
      if (dateFrom > dateTo) throw new BadRequestException('Date range outside plan validity');

      const baseRates = await this.baseRateRepo.find({
        where: { tenantId: ratePlan.tenantId, hotelId: ratePlan.hotelId, isActive: true },
      });
      if (baseRates.length === 0) return { items: [], skippedRoomTypeIds: [] };

      const existingRoomTypes = opts.skipRoomsWithPricing
        ? new Set(await getRoomTypesForPlan(manager.getRepository(RatePlanPricing), ratePlan.id))
        : new Set<string>();

      const created: RatePlanPricing[] = [];
      const skipped: string[] = [];
      for (const baseRate of baseRates) {
        if (existingRoomTypes.has(baseRate.roomTypeId)) {
          skipped.push(baseRate.roomTypeId);
          continue;
        }
        const segments = subtractBlackouts(dateFrom, dateTo, ratePlan.blackoutPeriods ?? []);
        const weekdayPrice = baseRate.useWeekdayWeekend && baseRate.weekdayRate != null ? Number(baseRate.weekdayRate) : null;
        const weekendPrice = baseRate.useWeekdayWeekend && baseRate.weekendRate != null ? Number(baseRate.weekendRate) : null;
        for (const seg of segments) {
          const row = manager.create(RatePlanPricing, {
            tenantId: ratePlan.tenantId,
            hotelId: ratePlan.hotelId,
            roomTypeId: baseRate.roomTypeId,
            ratePlanId: ratePlan.id,
            startDate: seg.start as unknown as Date,
            endDate: seg.end as unknown as Date,
            basePrice: Number(baseRate.baseRate),
            mondayPrice: weekdayPrice,
            tuesdayPrice: weekdayPrice,
            wednesdayPrice: weekdayPrice,
            thursdayPrice: weekdayPrice,
            fridayPrice: weekendPrice,
            saturdayPrice: weekendPrice,
            sundayPrice: weekendPrice,
            isActive: true,
            source: 'manual',
          });
          try {
            const saved = await manager.save(row);
            created.push(saved);
          } catch (e: any) {
            if (e?.code === '23505') continue;
            throw e;
          }
        }
      }
      return { items: created, skippedRoomTypeIds: skipped };
    });
  }

  async undo(opts: { tenantId: string; logId: string; performedBy?: string; performedByName?: string }): Promise<RatePlanExtensionLog> {
    const log = await this.logRepo.findOne({ where: { id: opts.logId } });
    if (!log) throw new NotFoundException('Extension log not found');
    if (log.tenantId !== opts.tenantId) throw new ForbiddenException('Tenant mismatch');
    if (log.status !== 'SUCCESS' && log.status !== 'PARTIAL') {
      throw new BadRequestException(`Log status ${log.status} cannot be undone`);
    }
    if (!log.undoExpiresAt || new Date() > log.undoExpiresAt) {
      throw new BadRequestException('Undo window expired');
    }
    if (log.createdPricingIds.length > 0) {
      await this.pricingRepo.update({ id: In(log.createdPricingIds) }, { isActive: false });
    }
    log.status = 'UNDONE';
    log.undoneAt = new Date();
    log.undoneBy = opts.performedBy ?? null;
    return this.logRepo.save(log);
  }

  /**
   * Legacy rate-plan-keyed coverage — returns empty after rate_plan_pricing drop.
   * Use {@link getWeeklyCoverage} instead.
   */
  async getCoverage(_tenantId: string, _hotelId: string) {
    return { items: [] as any[] };
  }

  /**
   * Per-room weekly pricing coverage. Reports rolling-365 status for each
   * (tenant × hotel × roomType) using room_type_weekly_pricing.
   */
  async getWeeklyCoverage(tenantId: string, hotelId: string) {
    const today = todayIctIso();
    const todayMonday = mondayOfWeekIso(today);

    // Rooms = those with an active base rate (eligible for cron extend).
    const baseRows = await this.baseRateRepo.find({
      where: { tenantId, hotelId, isActive: true },
      select: ['roomTypeId'] as any,
    });
    const roomTypeIds = Array.from(new Set(baseRows.map((r: any) => r.roomTypeId)));
    if (roomTypeIds.length === 0) return { items: [] as any[] };

    const rtNames = new Map<string, string>();
    try {
      const res: any = await firstValueFrom(
        this.inventoryClient
          .send('inventory.room-types.get-by-ids', { tenantId, roomTypeIds })
          .pipe(timeout(3000)),
      );
      const list: Array<{ id: string; name: string }> = res?.data ?? [];
      for (const r of list) rtNames.set(r.id, r.name);
    } catch {
      // inventory unreachable — name falls back to id
    }

    // One pass: for each room pull active weekly start_dates ASC.
    const weeklyMap = new Map<string, string[]>();
    const rows: Array<{ room_type_id: string; start_date: string }> = await this.dataSource.query(
      `SELECT room_type_id, start_date::text AS start_date
         FROM room_type_weekly_pricing
        WHERE tenant_id = $1 AND hotel_id = $2 AND is_active = true
          AND room_type_id = ANY($3::uuid[])
        ORDER BY start_date ASC`,
      [tenantId, hotelId, roomTypeIds],
    );
    for (const r of rows) {
      const arr = weeklyMap.get(r.room_type_id) ?? [];
      arr.push(r.start_date);
      weeklyMap.set(r.room_type_id, arr);
    }

    const items = roomTypeIds.map((roomTypeId) => {
      const starts = weeklyMap.get(roomTypeId) ?? [];
      const latestWeekStart = starts.length > 0 ? starts[starts.length - 1] : null;
      const latestCoverageDate = latestWeekStart ? addDaysIso(latestWeekStart, 6) : null;
      const daysRemaining = latestCoverageDate ? diffDays(latestCoverageDate, today) : -1;
      const severity: 'red' | 'yellow' | 'green' =
        daysRemaining < 14 ? 'red' : daysRemaining < 60 ? 'yellow' : 'green';

      // Gaps: missing Mondays from todayMonday..latestWeekStart.
      const gaps: Array<{ weekStart: string }> = [];
      if (latestWeekStart && latestWeekStart >= todayMonday) {
        const present = new Set(starts);
        let cursor = todayMonday;
        while (cursor <= latestWeekStart) {
          if (!present.has(cursor)) gaps.push({ weekStart: cursor });
          cursor = addDaysIso(cursor, 7);
        }
      }

      return {
        roomTypeId,
        roomTypeName: rtNames.get(roomTypeId) ?? roomTypeId,
        latestWeekStart,
        latestCoverageDate,
        daysRemaining,
        severity,
        totalWeeks: starts.length,
        hasGaps: gaps.length > 0,
        gaps,
      };
    });

    return { items };
  }

  async getLogs(filter: {
    tenantId: string;
    hotelId?: string;
    ratePlanId?: string;
    source?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filter.page ?? 1;
    const limit = Math.min(filter.limit ?? 50, 200);
    const qb = this.logRepo
      .createQueryBuilder('l')
      .where('l.tenant_id = :tenantId', { tenantId: filter.tenantId });
    if (filter.hotelId) qb.andWhere('l.hotel_id = :hotelId', { hotelId: filter.hotelId });
    if (filter.ratePlanId) qb.andWhere('l.rate_plan_id = :rpId', { rpId: filter.ratePlanId });
    if (filter.source) qb.andWhere('l.source = :source', { source: filter.source });
    if (filter.status) qb.andWhere('l.status = :status', { status: filter.status });
    if (filter.dateFrom) qb.andWhere('l.created_at >= :df', { df: filter.dateFrom });
    if (filter.dateTo) qb.andWhere('l.created_at <= :dt', { dt: filter.dateTo });
    const [items, total] = await qb
      .orderBy('l.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  async getRuns(filter: { dateFrom?: string; dateTo?: string; page?: number; limit?: number }) {
    const page = filter.page ?? 1;
    const limit = Math.min(filter.limit ?? 50, 200);
    const qb = this.runRepo.createQueryBuilder('r');
    if (filter.dateFrom) qb.andWhere('r.started_at >= :df', { df: filter.dateFrom });
    if (filter.dateTo) qb.andWhere('r.started_at <= :dt', { dt: filter.dateTo });
    const [items, total] = await qb
      .orderBy('r.started_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  async getHealth() {
    const last = await this.runRepo.findOne({ where: {}, order: { startedAt: 'DESC' } });
    if (!last) {
      return { isHealthy: false, lastRunAt: null, lastRunStatus: null, hoursSinceLastRun: -1 };
    }
    const hoursSince = (Date.now() - last.startedAt.getTime()) / 3600_000;
    return {
      isHealthy: hoursSince < 26 && last.status !== 'FAILED',
      lastRunAt: last.startedAt.toISOString(),
      lastRunStatus: last.status,
      hoursSinceLastRun: Math.round(hoursSince * 10) / 10,
    };
  }

  async purgeOldLogs(retentionDays = 180) {
    const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
    await this.logRepo.createQueryBuilder().delete().where('created_at < :cutoff', { cutoff }).execute();
    await this.runRepo.createQueryBuilder().delete().where('started_at < :cutoff', { cutoff }).execute();
  }

  private async checkRateLimit(ratePlanId: string, performedBy?: string) {
    if (!performedBy) return;
    const cutoff = new Date(Date.now() - RATE_LIMIT_SECONDS * 1000);
    const recent = await this.logRepo
      .createQueryBuilder('l')
      .where('l.rate_plan_id = :rpId', { rpId: ratePlanId })
      .andWhere('l.performed_by = :pb', { pb: performedBy })
      .andWhere('l.created_at > :cutoff', { cutoff })
      .getCount();
    if (recent > 0) {
      throw new BadRequestException(`Please wait ${RATE_LIMIT_SECONDS}s between manual extends`);
    }
  }
}
