import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { MealPlanRate } from '../database/entities/meal-plan-rate.entity';

@Injectable()
export class MealPlanRatesRepository extends Repository<MealPlanRate> {
  constructor(private dataSource: DataSource) {
    super(MealPlanRate, dataSource.createEntityManager());
  }

  async findByRoomType(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
  ): Promise<MealPlanRate[]> {
    return this.find({
      where: { tenantId, hotelId, roomTypeId, isActive: true },
      order: { mealPlanType: 'ASC' },
    });
  }

  async findAllByHotel(tenantId: string, hotelId: string): Promise<MealPlanRate[]> {
    return this.find({
      where: { tenantId, hotelId },
      order: { roomTypeId: 'ASC', mealPlanType: 'ASC' },
    });
  }

  async findByMealPlanType(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    mealPlanType: string,
  ): Promise<MealPlanRate | null> {
    return this.findOne({
      where: { tenantId, hotelId, roomTypeId, mealPlanType },
    });
  }
}
