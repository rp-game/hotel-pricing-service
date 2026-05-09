import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { BaseRateRepository } from '../database/repositories/base-rate.repository';
import { ChannelPricingService } from './channel-pricing.service';
import { ChannelPricingNatsController } from './channel-pricing-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ChannelRateMapping, RatePlanPricing, RatePlan])],
  controllers: [ChannelPricingNatsController],
  providers: [ChannelPricingService, BaseRateRepository],
  exports: [ChannelPricingService],
})
export class ChannelPricingModule {}
