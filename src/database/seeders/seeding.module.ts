import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BaseRate } from '../entities/base-rate.entity';
import { SeasonalRate } from '../entities/seasonal-rate.entity';
import { Promotion } from '../entities/promotion.entity';
import { PricingSeeder } from './pricing.seeder';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BaseRate,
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