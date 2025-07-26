import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { YieldManagementController } from './yield-management.controller';
import { YieldManagementService } from './yield-management.service';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { BaseRate } from 'src/database/entities/base-rate.entity';
import { DynamicPricingRuleRepository, OccupancyDataRepository, BaseRateRepository } from 'src/database/repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([DynamicPricingRule, OccupancyData, BaseRate]),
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
