import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanService } from './rate-plan.service';
import { RatePlansController } from './rate-plans.controller';
import { RatePlansNatsController } from './rate-plans-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([RatePlan, ChannelRateMapping])],
  controllers: [RatePlansController, RatePlansNatsController],
  providers: [RatePlanService],
  exports: [RatePlanService],
})
export class RatePlansModule {}
