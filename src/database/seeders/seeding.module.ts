import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomTypeBaseRate } from '../entities/room-type-base-rate.entity';
import { RatePlanPricing } from '../entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../entities/seasonal-rate.entity';
import { Promotion } from '../entities/promotion.entity';
import { PricingSeeder } from './pricing.seeder';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RoomTypeBaseRate,
      RatePlanPricing,
      SeasonalRate,
      Promotion
    ])
  ],
  providers: [
    PricingSeeder
  ],
  exports: [
    PricingSeeder
  ]
})
export class SeedingModule {}