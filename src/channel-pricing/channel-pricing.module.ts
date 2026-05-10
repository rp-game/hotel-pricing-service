import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { ChannelPricingService } from './channel-pricing.service';
import { ChannelPricingNatsController } from './channel-pricing-nats.controller';
import { RoomTypeWeeklyPricingModule } from '../room-type-weekly-pricing/room-type-weekly-pricing.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RatePlan, RoomTypeBaseRate]),
    RoomTypeWeeklyPricingModule,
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
      {
        name: 'CHANNEL_SERVICE',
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
  providers: [ChannelPricingService],
  exports: [ChannelPricingService],
})
export class ChannelPricingModule {}
