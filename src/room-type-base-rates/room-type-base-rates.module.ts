import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { RoomTypeBaseRatesService } from './room-type-base-rates.service';
import { RoomTypeBaseRatesNatsController } from './room-type-base-rates-nats.controller';
import { PricingAuditModule } from '../common/pricing-audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RoomTypeBaseRate]),
    PricingAuditModule,
    ClientsModule.register([
      {
        name: 'PRICING_NATS',
        transport: Transport.NATS,
        options: {
          servers: [process.env.NATS_URL || 'nats://nats:4222'],
        },
      },
    ]),
  ],
  controllers: [RoomTypeBaseRatesNatsController],
  providers: [RoomTypeBaseRatesService],
  exports: [RoomTypeBaseRatesService],
})
export class RoomTypeBaseRatesModule {}
