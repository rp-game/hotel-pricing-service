import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { BaseRateRepository } from '../database/repositories/base-rate.repository';
import { ChannelPricingService } from './channel-pricing.service';
import { ChannelPricingNatsController } from './channel-pricing-nats.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChannelRateMapping, RatePlanPricing, RatePlan, RoomTypeBaseRate]),
    ClientsModule.registerAsync([
      {
        name: 'INVENTORY_SERVICE',
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.NATS,
          options: {
            servers: [configService.get<string>('NATS_URL', 'nats://nats:4222')],
          },
        }),
        inject: [ConfigService],
      },
    ]),
  ],
  controllers: [ChannelPricingNatsController],
  providers: [ChannelPricingService, BaseRateRepository],
  exports: [ChannelPricingService],
})
export class ChannelPricingModule {}
