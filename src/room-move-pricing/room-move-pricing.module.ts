import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomMovePricingController } from './room-move-pricing.controller';
import { RoomMovePricingService } from './room-move-pricing.service';
import { RatesModule } from '../rates/rates.module';
import { BaseRate } from '../database/entities/base-rate.entity';
import { PriceHistory } from '../database/entities/price-history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([BaseRate, PriceHistory]),
    RatesModule, // Import to use RatesService
  ],
  controllers: [RoomMovePricingController],
  providers: [RoomMovePricingService],
  exports: [RoomMovePricingService],
})
export class RoomMovePricingModule {}