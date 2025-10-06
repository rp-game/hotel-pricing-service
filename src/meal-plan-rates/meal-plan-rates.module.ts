import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MealPlanRate } from '../database/entities/meal-plan-rate.entity';
import { MealPlanRatesService } from './meal-plan-rates.service';
import { MealPlanRatesRepository } from './meal-plan-rates.repository';
import { MealPlanRatesNatsController } from './meal-plan-rates-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([MealPlanRate])],
  controllers: [MealPlanRatesNatsController],
  providers: [MealPlanRatesService, MealPlanRatesRepository],
  exports: [MealPlanRatesService],
})
export class MealPlanRatesModule {}
