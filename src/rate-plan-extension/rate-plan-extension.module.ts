import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { RatePlanExtensionRun } from '../database/entities/rate-plan-extension-run.entity';
import { RatePlanExtensionLog } from '../database/entities/rate-plan-extension-log.entity';
import { RatePlanExtensionService } from './rate-plan-extension.service';
import { RatePlanExtensionCron } from './rate-plan-extension.cron';
import { RatePlanExtensionNatsController } from './rate-plan-extension-nats.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RatePlan,
      RatePlanPricing,
      RoomTypeBaseRate,
      RatePlanExtensionRun,
      RatePlanExtensionLog,
    ]),
  ],
  controllers: [RatePlanExtensionNatsController],
  providers: [RatePlanExtensionService, RatePlanExtensionCron],
  exports: [RatePlanExtensionService],
})
export class RatePlanExtensionModule {}
