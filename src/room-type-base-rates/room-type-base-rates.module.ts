import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { RoomTypeBaseRatesService } from './room-type-base-rates.service';
import { RoomTypeBaseRatesNatsController } from './room-type-base-rates-nats.controller';
import { PricingAuditModule } from '../common/pricing-audit.module';

@Module({
  imports: [TypeOrmModule.forFeature([RoomTypeBaseRate]), PricingAuditModule],
  controllers: [RoomTypeBaseRatesNatsController],
  providers: [RoomTypeBaseRatesService],
  exports: [RoomTypeBaseRatesService],
})
export class RoomTypeBaseRatesModule {}
