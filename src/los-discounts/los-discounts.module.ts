import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LosDiscount } from '../database/entities/los-discount.entity';
import { LosDiscountsService } from './los-discounts.service';
import { LosDiscountsRepository } from './los-discounts.repository';
import { LosDiscountsNatsController } from './los-discounts-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LosDiscount])],
  controllers: [LosDiscountsNatsController],
  providers: [LosDiscountsService, LosDiscountsRepository],
  exports: [LosDiscountsService],
})
export class LosDiscountsModule {}
