import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { MealPlanRatesService } from './meal-plan-rates.service';
import { CreateMealPlanRateDto } from './dto/create-meal-plan-rate.dto';
import { UpdateMealPlanRateDto } from './dto/update-meal-plan-rate.dto';
import {
  FindAllMealPlanRatesRequest,
  FindAllMealPlanRatesNatsResponse,
  FindMealPlanRateByIdRequest,
  FindMealPlanRateByIdNatsResponse,
  CreateMealPlanRateRequest,
  CreateMealPlanRateNatsResponse,
  UpdateMealPlanRateRequest,
  UpdateMealPlanRateNatsResponse,
  DeleteMealPlanRateRequest,
  DeleteMealPlanRateNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { convertDatesToISO, convertArrayDatesToISO } from '../common/contract-type-converters';

@Controller()
export class MealPlanRatesNatsController {
  private readonly logger = new Logger(MealPlanRatesNatsController.name);

  constructor(private readonly service: MealPlanRatesService) {}

  @MessagePattern('pricing.meal-plan-rates.findAll')
  async findAll(@Payload() data: FindAllMealPlanRatesRequest): Promise<FindAllMealPlanRatesNatsResponse> {
    try {
      this.logger.log(`NATS: Finding meal plan rates for hotel ${data.hotelId}`);

      const rates = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({ data: convertArrayDatesToISO(rates) });
    } catch (error) {
      this.logger.error(`NATS: Error finding meal plan rates: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.meal-plan-rates.findById')
  async findById(@Payload() data: FindMealPlanRateByIdRequest): Promise<FindMealPlanRateByIdNatsResponse> {
    try {
      this.logger.log(`NATS: Finding meal plan rate ${data.id}`);

      const rate = await this.service.findById(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: convertDatesToISO(rate) });
    } catch (error) {
      this.logger.error(`NATS: Error finding meal plan rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.meal-plan-rates.create')
  async create(@Payload() dto: CreateMealPlanRateRequest): Promise<CreateMealPlanRateNatsResponse> {
    try {
      this.logger.log(`NATS: Creating meal plan rate ${dto.mealPlanType} for room type ${dto.roomTypeId}`);

      const rate = await this.service.create(dto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(rate),
        message: 'Meal plan rate created successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error creating meal plan rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.meal-plan-rates.update')
  async update(@Payload() data: UpdateMealPlanRateRequest): Promise<UpdateMealPlanRateNatsResponse> {
    try {
      this.logger.log(`NATS: Updating meal plan rate ${data.id}`);

      const { id, tenantId, ...updateDto } = data;
      const rate = await this.service.update(id, tenantId, updateDto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(rate),
        message: 'Meal plan rate updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error updating meal plan rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.meal-plan-rates.delete')
  async delete(@Payload() data: DeleteMealPlanRateRequest): Promise<DeleteMealPlanRateNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting meal plan rate ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return NatsResponseHelper.success({
        message: 'Meal plan rate deleted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error deleting meal plan rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
