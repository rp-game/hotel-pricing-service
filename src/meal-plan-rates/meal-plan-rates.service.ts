import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { MealPlanRatesRepository } from './meal-plan-rates.repository';
import { CreateMealPlanRateDto } from './dto/create-meal-plan-rate.dto';
import { UpdateMealPlanRateDto } from './dto/update-meal-plan-rate.dto';
import { MealPlanRate } from '../database/entities/meal-plan-rate.entity';

const VALID_MEAL_PLAN_TYPES = ['RO', 'BB', 'HB', 'FB', 'AI'];

@Injectable()
export class MealPlanRatesService {
  private readonly logger = new Logger(MealPlanRatesService.name);

  constructor(private readonly repository: MealPlanRatesRepository) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<MealPlanRate[]> {
    if (roomTypeId) {
      return this.repository.findByRoomType(tenantId, hotelId, roomTypeId);
    }
    return this.repository.findAllByHotel(tenantId, hotelId);
  }

  async findById(id: string, tenantId: string): Promise<MealPlanRate> {
    const rate = await this.repository.findOne({ where: { id, tenantId } });

    if (!rate) {
      throw new NotFoundException(`Meal plan rate with ID ${id} not found`);
    }

    return rate;
  }

  async create(dto: CreateMealPlanRateDto): Promise<MealPlanRate> {
    this.logger.log(`Creating meal plan rate ${dto.mealPlanType} for room type ${dto.roomTypeId}`);

    if (!VALID_MEAL_PLAN_TYPES.includes(dto.mealPlanType.toUpperCase())) {
      throw new BadRequestException(
        `Invalid meal plan type. Valid types: ${VALID_MEAL_PLAN_TYPES.join(', ')}`,
      );
    }

    const existing = await this.repository.findByMealPlanType(
      dto.tenantId,
      dto.hotelId,
      dto.roomTypeId,
      dto.mealPlanType,
    );

    if (existing) {
      throw new BadRequestException(
        `Meal plan rate already exists for this room type and meal plan type`,
      );
    }

    const rate = this.repository.create({
      ...dto,
      mealPlanType: dto.mealPlanType.toUpperCase(),
      currency: dto.currency ?? 'VND',
      isActive: dto.isActive ?? true,
    });

    return this.repository.save(rate);
  }

  async update(id: string, tenantId: string, dto: UpdateMealPlanRateDto): Promise<MealPlanRate> {
    this.logger.log(`Updating meal plan rate ${id}`);

    const rate = await this.findById(id, tenantId);

    Object.assign(rate, dto);
    return this.repository.save(rate);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    this.logger.log(`Deleting meal plan rate ${id}`);

    const rate = await this.findById(id, tenantId);
    await this.repository.remove(rate);
  }
}
