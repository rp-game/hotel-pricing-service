# Pricing — Nhập theo tuần, override theo DOW

**Status:** Draft v6 — fixed inconsistencies.
**Scope:** Thêm Layer 1a `room_type_weekly_pricing` (giá tuần + DOW pattern). Vứt rate_plan_pricing (giá tuyệt đối) + Phase B drawer. Rate plan giờ CHỈ adjustment qua `derivationType/derivationValue` đã có sẵn.
**Date:** 2026-05-10

---

## 0. Architecture

### 0.1 Pricing layers (sau refactor)

```
Layer 1a (NEW): room_type_weekly_pricing
  per (hotel × room × weekStartDate)
  columns: price, overrides JSONB { "<dow 1..7>": price }
  cron auto-extend rolling 365d
       ↓ fallback nếu không có row tuần phủ D
Layer 1b (KEEP): room_type_base_rates
  baseRate / weekdayRate / weekendRate (legacy fallback)
       ↓
Layer 2: rate_plan adjustment
  Đọc trực tiếp từ `rate_plans.derivationType` + `derivationValue` (đã có sẵn)
  KHÔNG có table riêng. KHÔNG lưu giá tuyệt đối.
       ↓
Layer 3: seasonal_rate (giữ — global per hotel)
       ↓
Layer 4: date_specific_rate (giữ — sự kiện ngày lẻ)
       ↓
Layer 5: promotion
```

### 0.2 Engine resolve ngày D cho (hotel, room, ratePlan)

```
1. base = lookup_weekly(hotel, room, D)
        = row.overrides[isoDow(D).toString()] ?? row.price       (nếu có row tuần)
        ELSE base = legacy_base_rate(hotel, room, D)              (fallback Layer 1b)
2. price = apply_seasonal(base, season covering D)
3. price = apply_date_specific(price, D)                          (override 1 ngày lẻ)
4. price = apply_rate_plan_adjustment(price, ratePlan)            (% / flat)
5. price = apply_promo(price, ratePlan, D)
```

### 0.3 Quyết định clarify (3-view review)

| Issue | Quyết |
|-------|-------|
| Multi-source ambiguity | `rate_plan_pricing` table+entity+service+data **DROP hoàn toàn**. Adjustment per plan dùng `rate_plans.derivationType` + `derivationValue` (đã có sẵn). |
| DOW convention | DOW = số 1..7. KHÔNG có khái niệm weekend trong Layer 1a. Bootstrap chỉ copy `base.baseRate` → `price`, `overrides = null`. User tự setup DOW pattern. |
| Repeat policy | Modal Repeat list các tuần conflict, mỗi tuần có checkbox **Đè / Bỏ qua**. |
| setDayOverride API | BỎ. Tuần + DOW override **set cùng lúc** qua `upsertWeek` (full payload price + overrides). Không thể có override mà không có price tuần. |
| Sự kiện ngày lẻ | VẪN thuộc Layer 1a — là override DOW của tuần chứa ngày đó. User vào tuần W → set `overrides[dow]`. Khi Repeat → tuần đích có override → preview list cho user chọn đè/bỏ qua. |

### 0.4 Implication

| Thành phần                  | Số phận                                                      |
|-----------------------------|--------------------------------------------------------------|
| `room_type_weekly_pricing`  | NEW table.                                                    |
| `room_type_base_rates`      | GIỮ. Fallback Layer 1b. UI "Room Rates" giữ.                  |
| `rate_plan_pricing` (table) | **DROP toàn bộ table + entity + service**. `rate_plans` đã có `derivationType` + `derivationValue` sẵn cho adjustment per plan. |
| Phase A cron                | Re-target: extend Layer 1a thay vì rate_plan_pricing.        |
| Phase B drawer + service    | DROP toàn bộ (FE drawer + 6 NATS pattern + 6 REST endpoint).  |
| Channel pricing             | Đọc Layer 1a → fallback Layer 1b.                            |
| Booking quote engine        | Thêm step 1 (weekly) + đổi step 4 (rate_plan adjustment).    |

### 0.5 Tradeoff & rủi ro

| Aspect                   | Rủi ro                                            |
|--------------------------|---------------------------------------------------|
| Data loss `rate_plan_pricing` | Greenfield — DROP table. Nếu có production data thật → cần backup hoặc convert sang `date_specific_rate` trước khi drop. |
| Engine compat            | base_rate fallback giữ → hotel chưa setup weekly vẫn quote OK. |
| Phase B vứt              | ~20h FE + 6 NATS + REST + service `rate-plan-pricing-detail.service.ts`. |
| Plan adjustment          | Reuse `rate_plans.derivationType/derivationValue` đã có. Plan BASE → no-op. Plan DERIVED → áp lên parent. |

---

## 1. Mental model

```
Tuần W26/2026 (start 22/06)          Phòng: Deluxe
┌────────────────────────────────────────────────────┐
│ Giá tuần: 1.000.000 ₫                              │
│ ┌────┬────┬────┬────┬──────┬──────┬──────┐         │
│ │ T2 │ T3 │ T4 │ T5 │ T6   │ T7   │ CN   │         │
│ │ 1M │ 1M │ 1M │ 1M │ 1.4M⚠│ 1.6M⚠│ 1.4M⚠│         │
│ └────┴────┴────┴────┴──────┴──────┴──────┘         │
│ [Repeat tuần này → 50 tuần kế]                     │
└────────────────────────────────────────────────────┘
```

- Nhập 1 số "Giá tuần" = áp 7 ngày.
- Override DOW (cell ngày trong tuần): set cùng `upsertWeek`. Dùng cho:
  - DOW pattern recurring (vd T6/T7/CN cao hơn T2-T5) — Repeat sẽ clone.
  - Sự kiện 1 ngày (vd 25/06) — override DOW của tuần W26. Khi Repeat các tuần kế, user sẽ thấy preview và chọn "Bỏ qua" tuần đó để override không lan.
- Repeat = clone row (cả `price` + `overrides` JSON) sang N tuần kế.

---

## 2. Storage

### 2.1 Table `room_type_weekly_pricing` (NEW)

| Column        | Type          | Semantic                                       |
|---------------|---------------|------------------------------------------------|
| `id`          | uuid          |                                                |
| `tenantId`    | uuid          |                                                |
| `hotelId`     | uuid          |                                                |
| `roomTypeId`  | uuid          |                                                |
| `startDate`   | date          | Thứ Hai của tuần (ISO Mon)                     |
| `price`       | numeric(18,2) | Giá tuần                                       |
| `overrides`   | jsonb         | `{ "<isoDow 1..7>": price }` sparse, nullable  |
| `currency`    | varchar(3)    | VND default                                    |
| `source`      | varchar(16)   | `'cron'` \| `'manual'`                         |
| `isActive`    | boolean       | Soft delete                                    |
| `createdAt`   | timestamptz   |                                                |
| `updatedAt`   | timestamptz   | Optimistic lock token                          |
| `createdBy`   | uuid?         |                                                |
| `updatedBy`   | uuid?         |                                                |

**Invariants:**
- `startDate.dow = MONDAY (ISO 1)`.
- 1 row active per (tenant, hotel, room, startDate).

**Indexes:**
```sql
CREATE UNIQUE INDEX uniq_rt_weekly_pricing_room_week
  ON room_type_weekly_pricing(tenant_id, hotel_id, room_type_id, start_date)
  WHERE is_active = true;
CREATE INDEX idx_rt_weekly_pricing_lookup
  ON room_type_weekly_pricing(tenant_id, hotel_id, room_type_id, start_date)
  WHERE is_active = true;
```

### 2.2 Drop `rate_plan_pricing`

DROP toàn bộ:
- Table `rate_plan_pricing` (data + columns + indexes).
- Entity `rate-plan-pricing.entity.ts`.
- Service `rate-plan-pricing-detail.service.ts`.
- Repository inject ở `rates.service.ts`, `channel-pricing.service.ts`.
- Seeder `seedBaseRates` trong `pricing.seeder.ts` (tên hàm misleading — thực ra seed `rate_plan_pricing`).

`occupancyRules` + `lengthOfStayRules`: out of scope doc này. Nếu cần restriction per plan sau này → tạo migration riêng (xem §10 OQ).

### 2.3 `rate_plans` (đã có sẵn — không sửa)

`rate_plans.derivationType` + `derivationValue` đã hoạt động. Plan `BASE` → no-op. Plan `DERIVED` → áp adjustment lên parent's price tại Layer 2.

### 2.4 Migration files

- `<ts1>-CreateRoomTypeWeeklyPricing.ts` — CREATE TABLE + indexes.
- `<ts2>-DropRatePlanPricing.ts` — DROP TABLE.

---

## 3. Backend

### 3.1 New module `room-type-weekly-pricing/`

Files:
- `room-type-weekly-pricing.module.ts`
- `room-type-weekly-pricing.service.ts`
- `room-type-weekly-pricing-nats.controller.ts`
- `database/entities/room-type-weekly-pricing.entity.ts`

### 3.2 NATS patterns

| Pattern                                     | Purpose                                                   |
|---------------------------------------------|-----------------------------------------------------------|
| `pricing.weekly.list`                       | List rows trong (hotel, room, dateFrom, dateTo).          |
| `pricing.weekly.upsertWeek`                 | Insert/update 1 row tuần. Optimistic lock `expectedUpdatedAt`. Set cả `price` + `overrides`. |
| `pricing.weekly.previewRepeat`              | Preview repeat: trả list tuần đích, mỗi tuần `{ exists, hasOverrides, currentPrice }`. |
| `pricing.weekly.executeRepeat`              | Execute repeat với decision per-week: `{ "<weekStart>": "overwrite" \| "skip" }`. |
| `pricing.weekly.softDelete`                 | Set `isActive=false`.                                      |
| `pricing.weekly.bulkSetWeek`                | Set price + overrides cho 1 tuần × N rooms cùng lúc (mỗi room input riêng). |
| `pricing.weekly.bootstrapFromBaseRate`      | 1 hotel × N rooms × M tuần forward. `price = base.baseRate`, `overrides = null`. |

### 3.3 Service methods

```ts
listWeeks(opts: { tenantId, hotelId, roomTypeId, dateFrom, dateTo }): Promise<WeeklyPricingItem[]>;

upsertWeek(opts: {
  tenantId, hotelId, roomTypeId,
  startDate: string,                              // YYYY-MM-DD Monday
  price: number,
  overrides: Record<'1'|'2'|'3'|'4'|'5'|'6'|'7', number> | null,
  expectedUpdatedAt?: string,
  source?: 'manual',
}): Promise<WeeklyPricingItem>;

previewRepeat(opts: {
  tenantId, hotelId, roomTypeId,
  sourceWeekStart: string,
  weeksToCopy: number,                            // 1..104
}): Promise<{
  source: WeeklyPricingItem,
  targets: Array<{
    weekStart: string,
    exists: boolean,
    hasOverrides: boolean,
    currentPrice: number | null,
  }>,
}>;

executeRepeat(opts: {
  tenantId, hotelId, roomTypeId,
  sourceWeekStart: string,
  weeksToCopy: number,
  decisions: Record<string /*weekStart*/, 'overwrite' | 'skip'>,
}): Promise<{ overwritten: number; created: number; skipped: number }>;

softDelete(opts: { id, tenantId, expectedUpdatedAt }): Promise<void>;

bulkSetWeek(opts: {
  tenantId, hotelId, startDate,                   // 1 tuần cụ thể
  rooms: Array<{
    roomTypeId,
    price: number,
    overrides: Record<string, number> | null,
  }>,
}): Promise<{ upserted: number }>;

bootstrapFromBaseRate(opts: {
  tenantId, hotelId,
  weeksForward: number,                           // default 52
  skipExistingWeeks: boolean,                     // default true
}): Promise<{ created: number; skippedRooms: string[] }>;
```

**Validate:**
- `startDate.dow == 1`.
- `overrides` keys ∈ `"1".."7"`.
- Tenant filter mọi query.
- Advisory lock `pg_advisory_xact_lock(hashtext(hotelId || roomTypeId))` cho `executeRepeat` + `bulkSetWeek`.
- Optimistic lock cho `upsertWeek` + `softDelete`.

### 3.4 Phase A cron re-target

Module `RatePlanExtensionService` → rename `WeeklyPricingExtensionService`:

**Bootstrap (manual trigger từ UI hoặc lần đầu hotel có data):**
- Source: `room_type_base_rates`. Mỗi (hotel, room) có 1 row.
- Tạo N tuần forward (default 52), `price = base.baseRate`, `overrides = null`, `source = 'cron'`.
- Skip room không có base_rate.

**Extend rolling (cron hourly/daily):**
- Đảm bảo mỗi (hotel, room) đã có ≥ 1 row → có tuần đến `today + 365`.
- Tuần thiếu → clone tuần gần nhất `source != 'manual'`. Nếu không tìm được (toàn manual hoặc 0 tuần) → fallback: clone tuần manual gần nhất (giữ overrides + price). Nếu vẫn không có → bootstrap từ base_rate.
- Skip: tuần `source = 'manual'` đã có → không đè.

**Edge cases:**
- Hotel chưa bootstrap (0 tuần) → cron skip (chỉ extend khi đã có ≥ 1 row). User phải bootstrap thủ công lần đầu.
- Hotel có manual override tuần X → cron không đè X, các tuần sau X clone từ X.

### 3.5 Engine resolve update

`pricing.rates.calculate`:
```ts
// Step 1: Layer 1a → fallback Layer 1b
let base = await weeklyPricingService.lookupPriceForDate(hotel, room, D);
if (base == null) {
  const legacyBaseRate = await baseRateService.findOne(hotel, room);
  base = legacyBaseRate?.useWeekdayWeekend
    ? (isWeekendByLegacy(D) ? legacyBaseRate.weekendRate : legacyBaseRate.weekdayRate)
    : (legacyBaseRate?.baseRate ?? 0);
}
// Step 2: seasonal
// Step 3: date_specific (sự kiện ngày lẻ)
// Step 4: rate_plan adjustment — đọc từ `rate_plans` đã có
//   if (plan.type === 'DERIVED') {
//     parent = quote_with_plan(plan.parentRatePlanId, D, visited);  // recurse, cycle-detect
//     if (plan.derivationType === 'PERCENTAGE') price = parent * (1 + plan.derivationValue/100);
//     else if (plan.derivationType === 'AMOUNT') price = parent + plan.derivationValue;
//   }
//   // plan.type === 'BASE' → price = base_after_seasonal_and_date_specific (no adjustment)
// Cycle detection: visited Set chứa planId; reject nếu plan đã visited (config sai → log + return base).
// Max recursion depth: 5.
// Step 5: promo
```

`weeklyPricingService.lookupPriceForDate(hotel, room, D)`:
```sql
SELECT price, overrides
FROM room_type_weekly_pricing
WHERE tenant_id = :t AND hotel_id = :h AND room_type_id = :r
  AND is_active
  AND start_date <= :D AND :D <= start_date + interval '6 days'
LIMIT 1;
```
Return `overrides[isoDow(D)] ?? price` (null nếu không có row).

### 3.6 Channel pricing update

`ChannelPricingService` đổi fallback chain:
```
weekly → base_rate → 0
```

### 3.7 REST gateway

`services/api-gateway/src/pricing/weekly-pricing.controller.ts` (NEW):

| Method | Path                                         | Purpose         |
|--------|----------------------------------------------|-----------------|
| GET    | `/pricing/weekly?hotelId&roomTypeId&dateFrom&dateTo` | List   |
| POST   | `/pricing/weekly/upsert`                     | Upsert week     |
| POST   | `/pricing/weekly/preview-repeat`             | Preview         |
| POST   | `/pricing/weekly/execute-repeat`             | Execute         |
| DELETE | `/pricing/weekly/:id?expectedUpdatedAt=...`  | Soft delete     |
| POST   | `/pricing/weekly/bulk-set-week`              | N rooms 1 week  |
| POST   | `/pricing/weekly/bootstrap-from-base-rate`   | Bootstrap       |

Mỗi endpoint có `@ApiResponse`.

### 3.8 Contracts

`services/contracts/src/pricing/types/weekly-pricing.types.ts` (NEW):
- `WeeklyPricingItem`
- `ListWeeklyRequest/Response`
- `UpsertWeekRequest/Response`
- `PreviewRepeatRequest/Response` (với `targets` array)
- `ExecuteRepeatRequest/Response`
- `SoftDeleteWeekRequest`
- `BulkSetWeekRequest/Response`
- `BootstrapFromBaseRateRequest/Response`

Bump version + Dockerfile pin.

---

## 4. Frontend

### 4.1 Vứt Phase B drawer

DELETE:
- `frontend/src/pages/rates/PricingDetailDrawer.tsx`
- `frontend/src/pages/rates/pricing-detail/PricingListTab.tsx`
- `frontend/src/pages/rates/pricing-detail/PricingRangeModal.tsx`
- `frontend/src/pages/rates/pricing-detail/SetupFromBaseRateModal.tsx`
- `frontend/src/pages/rates/pricing-detail/usePricingRanges.ts`

MODIFY:
- `RatePlans.tsx` — bỏ icon 📅.
- `AutoExtend.tsx` — bỏ deeplink drawer.

### 4.2 Page mới "Giá tuần" — `WeeklyPricing.tsx`

```
┌─────────────────────────────────────────────────────────────────────┐
│  Giá tuần — Hotel: Grand Hotel Hanoi                                │
│  Phòng: [Deluxe ▾]                                                  │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │ [◀ Tuần W26/2026 (22/06–28/06) ▶]   [Đi tới ngày: ___]         │ │
│  └────────────────────────────────────────────────────────────────┘ │
│  Tab: [Tuần] [Lịch (heatmap)]                                       │
│                                                                      │
│  <Main view>                                                         │
└─────────────────────────────────────────────────────────────────────┘
```

### 4.3 Week panel

```
Tuần W26/2026 (22/06 – 28/06)
─────────────────────────────────────────
Giá tuần: [ 1.000.000 ] ₫              [Save]

┌──────┬──────┬──────┬──────┬──────┬──────┬──────┐
│ T2(1)│ T3(2)│ T4(3)│ T5(4)│ T6(5)│ T7(6)│ CN(7)│
│ 22/06│ 23/06│ 24/06│ 25/06│ 26/06│ 27/06│ 28/06│
│  —   │  —   │  —   │  —   │ 1.4M │ 1.6M │ 1.4M │
└──────┴──────┴──────┴──────┴──────┴──────┴──────┘
Ô "—" = dùng giá tuần. Nhập số vào ô = override DOW đó.

Source: 🤖 cron / 👤 manual

[Repeat tuần → N tuần]    [Áp cho N phòng]
```

- 1 form, 1 Save. Không có inline edit per-cell.
- Để trống ô DOW → `overrides[dow]` = null (inherit `price`).
- Nhập số → `overrides[dow]` = số.
- Save → `upsertWeek({ price, overrides, expectedUpdatedAt })`.
- Empty state (chưa có row): "Tuần này dùng base_rate. [Tạo tuần]" → form pre-fill `price = base.baseRate, overrides = null`.

### 4.4 Repeat modal — preview + per-week decision

```
Repeat tuần W26/2026 → các tuần kế tiếp
─────────────────────────────────────────
Số tuần copy: [ 50 ]

Sau khi click Preview, list tuần đích:
┌────────────────────────────────────────────────────┐
│ Tuần        │ Trạng thái        │ Action           │
├─────────────┼───────────────────┼──────────────────┤
│ W27 (29/06) │ Trống             │ ⚪ Tạo (default) │
│ W28 (06/07) │ Trống             │ ⚪ Tạo           │
│ W29 (13/07) │ Đã có: 1.0M       │ ◉ Đè ○ Bỏ qua    │
│ W30 (20/07) │ Đã có: 2.5M ⚠ovr  │ ○ Đè ◉ Bỏ qua    │
│ ...                                                │
└────────────────────────────────────────────────────┘
[Đè tất cả] [Bỏ qua tất cả]   ← bulk action

                          [Cancel] [Confirm]
```

Tuần đã có override → default Bỏ qua (safe).
Tuần đã có giá nhưng không override → default Đè.
Tuần trống → tạo mới (không cần checkbox).

### 4.5 Bulk set N rooms (1 tuần)

```
Áp giá tuần W26/2026 cho nhiều phòng
─────────────────────────────────────
Phòng (multi-row):
┌──────────┬────────────┬──────────────────────────┐
│ Phòng    │ Giá tuần   │ Override DOW (optional)  │
├──────────┼────────────┼──────────────────────────┤
│ ☑ Deluxe │ 1.000.000  │ T6:1.4M T7:1.6M CN:1.4M  │
│ ☑ Std    │   800.000  │ T6:1.0M T7:1.2M CN:1.0M  │
│ ☐ Suite  │            │                          │
│ ☑ Junior │ 1.500.000  │ (none)                   │
└──────────┴────────────┴──────────────────────────┘

                        [Cancel] [Áp 3 phòng]
```

Mỗi room có price + overrides riêng (không share).

### 4.6 Calendar view (heatmap)

```
Tháng 06/2026                Phòng: [Deluxe ▾]
Hiển thị: ◉ % chênh price tuần  ○ Giá VND

  T2    T3    T4    T5    T6    T7    CN
              +0%   +0%  +40%  +60%  +40%
 +0%   +0%   +0%   +0%  +40%  +60%  +40%
 +0%   +0%   +0%   +0%  +40%  +60%  +40%
 +0%   +0%   +0%   +0%  +40%  +60%  +40%
 ...

🟦 ≤ price  🟨 +1..+50%  🟧 +51..+200%  🟥 >+200%
```

Click ô → hint "Sửa override DOW này ở Week panel". Click tên tuần → mở Week panel.

### 4.7 Files

**ADD:**
- `frontend/src/pages/pricing/WeeklyPricing.tsx`
- `frontend/src/pages/pricing/weekly/WeekPanel.tsx`
- `frontend/src/pages/pricing/weekly/CalendarHeatmap.tsx`
- `frontend/src/pages/pricing/weekly/RepeatWeekModal.tsx`
- `frontend/src/pages/pricing/weekly/BulkSetWeekModal.tsx`
- `frontend/src/pages/pricing/weekly/useWeeklyPricing.ts` (Tanstack hooks)

**ROUTE:** sidebar "Cấu hình giá → Giá tuần".

**i18n:** namespace `pricing.weekly.*`.

### 4.8 RBAC

`usePermissionCheck('pricing.write')`. Read-only role disable buttons + tooltip.

---

## 5. User workflows

| TH                                | Bước                                                              |
|-----------------------------------|-------------------------------------------------------------------|
| Hotel mới chưa setup tuần         | Page → empty state → "Bootstrap từ base_rate" → 52 tuần × N phòng |
| Đặt giá tuần đồng đều             | Chọn tuần → "Giá tuần" 1M → Save                                  |
| Cuối tuần đắt hơn                 | Tuần đầu → override DOW 5,6,7 → Save → Repeat 50 tuần            |
| Áp 1 tuần cho N phòng             | "Áp cho N phòng" → tick rooms + nhập price/overrides → Save       |
| Sửa giá liên tục N tuần           | Tuần đầu → Save → Repeat N tuần (preview các tuần đè/skip)        |
| Sự kiện ngày lẻ (25/06)           | Vào tuần W26 → override DOW T4 = 3M → Save. Override chỉ áp tuần W26. Các tuần khác Repeat từ template thường → giữ nguyên override 25/06. |
| Audit ngày X áp giá nào           | Tab Lịch → tooltip ô                                              |

---

## 6. Steps

1. Migration + entity `room_type_weekly_pricing` + indexes. (1h)
2. Migration DROP `rate_plan_pricing` table + entity + service + repo injects. (1.5h)
3. Contracts types + bump version. (1h)
4. Backend module `room-type-weekly-pricing/` — service + NATS + 7 patterns. (5h)
5. Phase A cron re-target — rename + bootstrap + extend hit weekly. (3h)
6. Engine update `pricing.rates.calculate` — insert weekly lookup + adjustment Layer 2 placeholder. (2.5h)
7. Channel pricing update fallback chain. (1h)
8. REST gateway 7 endpoints. (1.5h)
9. Vứt Phase B drawer FE + 6 NATS pattern + REST. (1.5h)
10. FE hook `useWeeklyPricing.ts`. (1h)
11. FE WeeklyPricing + WeekPanel + RepeatWeekModal + BulkSetWeekModal. (5h)
12. FE CalendarHeatmap. (3h)
13. i18n + RBAC + responsive. (1.5h)
14. Smoke test full flow. (2h)

**Total ~30h.**

---

## 7. Critical files

### Backend NEW
- `services/pricing-service/src/database/migrations/<ts>-CreateRoomTypeWeeklyPricing.ts`
- `services/pricing-service/src/database/migrations/<ts>-DropRatePlanPricing.ts`
- `services/pricing-service/src/database/entities/room-type-weekly-pricing.entity.ts`
- `services/pricing-service/src/room-type-weekly-pricing/*` (module, service, NATS controller)
- `services/contracts/src/pricing/types/weekly-pricing.types.ts`
- `services/api-gateway/src/pricing/weekly-pricing.controller.ts`

### Backend MODIFY
- `services/pricing-service/src/rate-plan-extension/rate-plan-extension.service.ts` (rename + re-target weekly)
- `services/pricing-service/src/rates/rates.service.ts` (engine + remove rate_plan_pricing repo inject)
- `services/pricing-service/src/channel-pricing/channel-pricing.service.ts` (remove rate_plan_pricing inject + fallback weekly)
- `services/pricing-service/src/database/seeders/pricing.seeder.ts` (remove `seedBaseRates`)
- `services/pricing-service/src/app.module.ts`
- `services/contracts/src/pricing/index.ts`

### Backend DELETE
- `services/pricing-service/src/database/entities/rate-plan-pricing.entity.ts`
- `services/pricing-service/src/rates/rate-plan-pricing-detail.service.ts`
- 6 NATS patterns trong `rates-nats.controller.ts` (`pricing.rates.{listByRatePlan, bulkCreateWithSplit, updateRange, softDelete, bootstrapFromBaseRate, detectConflicts}`)
- 6 REST endpoints trong `services/api-gateway/src/pricing/rate-plans.controller.ts` (pricing-detail/*)
- Contract types `services/contracts/src/pricing/types/rate-plan-pricing-detail.types.ts`

### Frontend NEW
- `frontend/src/pages/pricing/WeeklyPricing.tsx`
- `frontend/src/pages/pricing/weekly/{WeekPanel,CalendarHeatmap,RepeatWeekModal,BulkSetWeekModal}.tsx`
- `frontend/src/pages/pricing/weekly/useWeeklyPricing.ts`

### Frontend DELETE
- `frontend/src/pages/rates/PricingDetailDrawer.tsx`
- `frontend/src/pages/rates/pricing-detail/{PricingListTab,PricingRangeModal,SetupFromBaseRateModal,usePricingRanges}.{tsx,ts}`

### Frontend MODIFY
- `frontend/src/pages/rates/RatePlans.tsx`, `AutoExtend.tsx`
- `frontend/src/lib/i18n/resources/{vi,en}/pricing.json`
- Sidebar config

---

## 8. Verification

1. Migration: `room_type_weekly_pricing` tồn tại + 2 index. `rate_plan_pricing` đã DROP table.
2. Bootstrap empty hotel → 52 row tuần × N phòng, `source='cron'`, `price = base.baseRate`, `overrides = null`.
3. Cron extend tuần kế: thêm row, không trùng, không đè manual.
4. UpsertWeek: đổi `price` 1M → quote ngày T2-CN trong tuần = 1M.
5. UpsertWeek với `overrides {5: 1.4M, 6: 1.6M, 7: 1.4M}` → quote T6=1.4M, T7=1.6M, CN=1.4M, T2-T5=1M.
6. Preview repeat: tuần trống → "Tạo". Tuần có giá → "Đè (default)". Tuần có overrides → "Bỏ qua (default)".
7. Execute repeat với decisions: created/overwritten/skipped đúng.
8. Quote engine: hotel chưa setup weekly → fallback base_rate (legacy still works).
9. Quote engine: hotel có weekly → ưu tiên weekly.
10. Optimistic lock: 2 user save cùng tuần → user 2 nhận 409.
11. Tenant isolation.
12. Booking quote: hotel có weekly setup → booking quote dùng giá weekly + adjustment Layer 2 (placeholder = 0%).
13. Channel pricing fallback chain: weekly → base_rate.
14. Phase B drawer xóa hoàn toàn.
15. `rate_plan_pricing` table không còn trong DB. Plans vẫn list được qua `rate_plans` table.
16. Plan adjustment recursion: plan A→B→C cycle → engine log error + return base, không infinite loop.

---

## 9. Out of scope

- **Restriction per plan** (`occupancyRules`, `lengthOfStayRules`): nếu cần sau, tạo migration riêng add cols vào `rate_plans`.
- **Cross-room copy pattern** — bulk set N rooms 1 tuần đã đủ.
- **Bulk import CSV / Excel paste**.
- **Approval workflow / audit UI** (capture `updatedBy` server, không UI).
- **Calendar drag-to-edit**.
- **Mobile-first**.
- **Tháng làm đơn vị nhập** — chỉ tuần.
- **Configurable first-day-of-week** — fix ISO Mon-Sun.
- **Layer 4 `date_specific_rate` UI** — đã có hoặc spec sau.
- **Yield management auto-adjust** theo lấp đầy.

---

## 10. Open questions

- [ ] **Production data `rate_plan_pricing`**: có data thật khách hàng đang dùng? Cần backup trước DROP TABLE? Nếu có → migrate sang `date_specific_rate` hoặc weekly tùy semantic, hoặc accept loss.
- [ ] **Repeat upper bound**: 104 tuần (2 năm) đủ không?
- [ ] **Page location**: tab mới song song "Room Rates" hay menu độc lập "Cấu hình giá → Giá tuần"?
- [ ] **Currency mismatch**: weekly có `currency`, base_rate cũng có. Hotel đổi currency → fallback chain xử lý sao? (Hiện em đề xuất reject nếu mismatch.)
- [ ] **Cron auto-bootstrap khi hotel chưa có row nào**: hiện em quyết cron skip (user phải bootstrap thủ công). Anh muốn cron auto-bootstrap khi detect base_rate có data?
- [ ] **`rate_plans` parent recursion depth**: hiện em fix max 5. OK không?
