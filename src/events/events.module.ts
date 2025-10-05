import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { RatePlanPricing } from 'src/database/entities/rate-plan-pricing.entity';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyDataRepository, BaseRateRepository, DynamicPricingRuleRepository } from 'src/database/repositories';
import { YieldManagementModule } from '../yield-management/yield-management.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OccupancyData, RatePlanPricing, DynamicPricingRule]),
    YieldManagementModule,
    ClientsModule.register([
      {
        name: 'EVENT_BUS',
        transport: Transport.NATS,
        options: {
          servers: [process.env.NATS_URL || 'nats://nats:4222'],
        },
      },
    ]),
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
