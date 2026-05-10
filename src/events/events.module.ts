import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { EventsService } from './events.service';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { DynamicPricingRule } from 'src/database/entities/dynamic-pricing-rule.entity';
import { OccupancyDataRepository, DynamicPricingRuleRepository } from 'src/database/repositories';
import { YieldManagementModule } from '../yield-management/yield-management.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OccupancyData, DynamicPricingRule]),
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
  controllers: [],
  providers: [
    EventsService,
    OccupancyDataRepository,
    DynamicPricingRuleRepository,
  ],
  exports: [EventsService],
})
export class EventsModule {}
