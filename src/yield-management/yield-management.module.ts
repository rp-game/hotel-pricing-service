import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { YieldManagementController } from './yield-management.controller';
import { YieldManagementService } from './yield-management.service';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { RatePlanPricing } from 'src/database/entities/rate-plan-pricing.entity';
import { DynamicPricingRuleRepository, OccupancyDataRepository, BaseRateRepository } from 'src/database/repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([DynamicPricingRule, OccupancyData, RatePlanPricing]),
  ],
  controllers: [YieldManagementController],
  providers: [
    YieldManagementService,
    DynamicPricingRuleRepository,
    OccupancyDataRepository,
    BaseRateRepository,
  ],
  exports: [YieldManagementService],
})
export class YieldManagementModule {}
