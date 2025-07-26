import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { BaseRate } from 'src/database/entities/base-rate.entity';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyDataRepository, BaseRateRepository, DynamicPricingRuleRepository } from 'src/database/repositories';
import { YieldManagementModule } from '../yield-management/yield-management.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OccupancyData, BaseRate, DynamicPricingRule]),
    YieldManagementModule,
  ],
  controllers: [EventsController],
  providers: [
    EventsService,
    OccupancyDataRepository,
    BaseRateRepository,
    DynamicPricingRuleRepository,
  ],
  exports: [EventsService],
})
export class EventsModule {}
