import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BaseRatesController } from './base-rates.controller';
import { BaseRatesService } from './base-rates.service';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { ChannelRate } from '../database/entities/channel-rate.entity';

@Module({
  imports: [TypeOrmModule.forFeature([RatePlanPricing, SeasonalRate, ChannelRate])],
  controllers: [BaseRatesController],
  providers: [BaseRatesService],
  exports: [BaseRatesService],
})
export class BaseRatesModule {}
