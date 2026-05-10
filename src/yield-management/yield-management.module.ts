import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { YieldManagementService } from './yield-management.service';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { DynamicPricingRuleRepository, OccupancyDataRepository } from 'src/database/repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([DynamicPricingRule, OccupancyData]),
  ],
  controllers: [],
  providers: [
    YieldManagementService,
    DynamicPricingRuleRepository,
    OccupancyDataRepository,
  ],
  exports: [YieldManagementService],
})
export class YieldManagementModule {}
