import { Repository } from 'typeorm';
// Legacy template selector — entity dropped; surrogate type kept so the file compiles.
type RatePlanPricing = any;

const MIN_TEMPLATE_DAYS = 30;

/**
 * Pick longest active range as template (avoids picking short promo overrides).
 * Tie-break: prefer newer endDate.
 * Per (ratePlan, roomType).
 */
export async function selectTemplatePerRoom(
  repo: Repository<RatePlanPricing>,
  ratePlanId: string,
  roomTypeId: string,
): Promise<RatePlanPricing | null> {
  const rows = await repo
    .createQueryBuilder('p')
    .where('p.rate_plan_id = :ratePlanId', { ratePlanId })
    .andWhere('p.room_type_id = :roomTypeId', { roomTypeId })
    .andWhere('p.is_active = true')
    .andWhere(`p.source <> 'manual'`)
    .andWhere('(p.end_date - p.start_date) >= :minDays', { minDays: MIN_TEMPLATE_DAYS })
    .orderBy('(p.end_date - p.start_date)', 'DESC')
    .addOrderBy('p.end_date', 'DESC')
    .limit(1)
    .getMany();
  return rows[0] ?? null;
}

export async function getRoomTypesForPlan(
  repo: Repository<RatePlanPricing>,
  ratePlanId: string,
): Promise<string[]> {
  const rows: Array<{ room_type_id: string }> = await repo
    .createQueryBuilder('p')
    .select('DISTINCT p.room_type_id', 'room_type_id')
    .where('p.rate_plan_id = :ratePlanId', { ratePlanId })
    .andWhere('p.is_active = true')
    .getRawMany();
  return rows.map((r) => r.room_type_id);
}

export async function findLatestEndDate(
  repo: Repository<RatePlanPricing>,
  ratePlanId: string,
  roomTypeId: string,
): Promise<string | null> {
  const row: { max: string | null } | undefined = await repo
    .createQueryBuilder('p')
    .select('MAX(p.end_date)::text', 'max')
    .where('p.rate_plan_id = :ratePlanId', { ratePlanId })
    .andWhere('p.room_type_id = :roomTypeId', { roomTypeId })
    .andWhere('p.is_active = true')
    .getRawOne();
  return row?.max ?? null;
}

function toIsoDate(v: any): string {
  if (!v) return '';
  if (typeof v === 'string') return v.slice(0, 10);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}

export function ratePlanPricingDate(v: any): string {
  return toIsoDate(v);
}
