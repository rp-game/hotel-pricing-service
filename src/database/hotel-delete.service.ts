import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class HotelDeleteService {
  constructor(private readonly dataSource: DataSource) {}

  async deleteByHotel(hotelId: string): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      let count = 0;

      // Children without hotelId — delete via parent subquery first
      const channelRateOverrideRows = await manager.query(
        `DELETE FROM "channel_rate_overrides" WHERE base_rate_id IN (SELECT id FROM "rate_plan_pricing" WHERE hotel_id = $1) RETURNING id`,
        [hotelId],
      );
      count += channelRateOverrideRows.length;

      const channelRateMappingRows = await manager.query(
        `DELETE FROM "channel_rate_mappings" WHERE rate_plan_id IN (SELECT id FROM "rate_plans" WHERE hotel_id = $1) RETURNING id`,
        [hotelId],
      );
      count += channelRateMappingRows.length;

      // Direct hotel-scoped tables (children before parents)
      const tables = [
        'hourly_peak_periods',
        'rate_plan_pricing',
        'rate_plan_history',
        'channel_rates',
        'date_specific_rates',
        'dynamic_pricing_rules',
        'extra_person_charges',
        'hourly_pricing_rules',
        'los_discounts',
        'meal_plan_rates',
        'occupancy_data',
        'price_histories',
        'pricing_audit_log',
        'promotion_usage',
        'room_type_base_rates',
        'seasonal_rates',
        'vouchers',
        'promotions',
        'rate_plans',
      ];

      for (const table of tables) {
        const rows = await manager.query(
          `DELETE FROM "${table}" WHERE hotel_id = $1 RETURNING id`,
          [hotelId],
        );
        count += rows.length;
      }

      return count;
    });
  }
}
