import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PromotionsNatsController } from './promotions-nats.controller';
import { PromotionsService } from './promotions.service';
import { Promotion } from '../database/entities/promotion.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Promotion])],
  controllers: [PromotionsNatsController],
  providers: [PromotionsService],
  exports: [PromotionsService],
})
export class PromotionsModule {}
