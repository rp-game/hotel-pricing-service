import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { MealPlanRatesRepository } from './meal-plan-rates.repository';
import { CreateMealPlanRateRequest, UpdateMealPlanRateRequest } from '@hotel/contracts/pricing';
import { MealPlanRate } from '../database/entities/meal-plan-rate.entity';
import { PricingAuditService } from '../common/pricing-audit.service';

const VALID_MEAL_PLAN_TYPES = ['RO', 'BB', 'HB', 'FB', 'AI'];

@Injectable()
export class MealPlanRatesService {
  private readonly logger = new Logger(MealPlanRatesService.name);

  constructor(
    private readonly repository: MealPlanRatesRepository,
    private readonly auditService: PricingAuditService,
  ) {}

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

  async create(dto: CreateMealPlanRateRequest): Promise<MealPlanRate> {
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

    const saved = await this.repository.save(rate);

    await this.auditService.record({
      tenantId: dto.tenantId, hotelId: dto.hotelId,
      resourceType: 'meal_plan_rate',
      resourceId: saved.id, resourceName: `${dto.mealPlanType.toUpperCase()} - ${dto.roomTypeId}`,
      action: 'CREATED', newData: { ...saved },
      performedBy: dto.performedBy, performedByName: dto.performedByName,
    });

    return saved;
  }

  async update(
    id: string,
    tenantId: string,
    dto: Partial<UpdateMealPlanRateRequest>,
    performedBy?: string,
    performedByName?: string,
  ): Promise<MealPlanRate> {
    this.logger.log(`Updating meal plan rate ${id}`);

    const rate = await this.findById(id, tenantId);
    const previous = { ...rate };

    Object.assign(rate, dto);
    const saved = await this.repository.save(rate);

    await this.auditService.record({
      tenantId, hotelId: rate.hotelId,
      resourceType: 'meal_plan_rate',
      resourceId: id, resourceName: `${rate.mealPlanType} - ${rate.roomTypeId}`,
      action: 'UPDATED', previousData: previous, newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  async delete(id: string, tenantId: string, performedBy?: string, performedByName?: string): Promise<void> {
    this.logger.log(`Deleting meal plan rate ${id}`);

    const rate = await this.findById(id, tenantId);
    await this.repository.remove(rate);

    await this.auditService.record({
      tenantId, hotelId: rate.hotelId,
      resourceType: 'meal_plan_rate',
      resourceId: id, resourceName: `${rate.mealPlanType} - ${rate.roomTypeId}`,
      action: 'DELETED', previousData: { ...rate },
      performedBy, performedByName,
    });
  }
}
