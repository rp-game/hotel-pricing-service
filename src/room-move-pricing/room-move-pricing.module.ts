import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomMovePricingController } from './room-move-pricing.controller';
import { RoomMovePricingService } from './room-move-pricing.service';
import { RatesModule } from '../rates/rates.module';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { PriceHistory } from '../database/entities/price-history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([RatePlanPricing, PriceHistory]),
    RatesModule, // Import to use RatesService
  ],
  controllers: [RoomMovePricingController],
  providers: [RoomMovePricingService],
  exports: [RoomMovePricingService],
})
export class RoomMovePricingModule {}