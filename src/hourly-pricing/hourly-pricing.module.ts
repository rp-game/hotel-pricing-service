import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HourlyPricingRule } from '../database/entities/hourly-pricing-rule.entity';
import { HourlyPeakPeriod } from '../database/entities/hourly-peak-period.entity';
import { HourlyPricingService } from './hourly-pricing.service';
import { HourlyPricingNatsController } from './hourly-pricing-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([HourlyPricingRule, HourlyPeakPeriod])],
  providers: [HourlyPricingService],
  controllers: [HourlyPricingNatsController],
  exports: [HourlyPricingService],
})
export class HourlyPricingModule {}
