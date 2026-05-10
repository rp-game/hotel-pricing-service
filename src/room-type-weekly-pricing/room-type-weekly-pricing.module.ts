import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomTypeWeeklyPricing } from '../database/entities/room-type-weekly-pricing.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { RoomTypeWeeklyPricingService } from './room-type-weekly-pricing.service';
import { RoomTypeWeeklyPricingNatsController } from './room-type-weekly-pricing-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([RoomTypeWeeklyPricing, RoomTypeBaseRate])],
  controllers: [RoomTypeWeeklyPricingNatsController],
  providers: [RoomTypeWeeklyPricingService],
  exports: [RoomTypeWeeklyPricingService],
})
export class RoomTypeWeeklyPricingModule {}
