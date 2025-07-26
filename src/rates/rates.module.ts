import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RatesController } from './rates.controller';
import { RatesNatsController } from './rates-nats.controller';
import { RatesService } from './rates.service';
import { BaseRate } from '../database/entities/base-rate.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { DynamicPricingRule } from '../database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from '../database/entities/occupancy-data.entity';
import { Promotion } from '../database/entities/promotion.entity';
import { YieldManagementModule } from '../yield-management/yield-management.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([BaseRate, SeasonalRate, DynamicPricingRule, OccupancyData, Promotion]),
    YieldManagementModule,
  ],
  controllers: [RatesController, RatesNatsController],
  providers: [RatesService],
  exports: [RatesService],
})
export class RatesModule {}
