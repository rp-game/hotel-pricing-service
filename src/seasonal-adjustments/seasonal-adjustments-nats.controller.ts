import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SeasonalAdjustmentsService } from './seasonal-adjustments.service';
import { CreateSeasonalAdjustmentDto } from './dto/create-seasonal-adjustment.dto';
import { UpdateSeasonalAdjustmentDto } from './dto/update-seasonal-adjustment.dto';
import {
  FindAllSeasonalAdjustmentsRequest,
  FindAllSeasonalAdjustmentsNatsResponse,
  FindSeasonalAdjustmentByIdRequest,
  FindSeasonalAdjustmentByIdNatsResponse,
  CreateSeasonalAdjustmentRequest,
  CreateSeasonalAdjustmentNatsResponse,
  UpdateSeasonalAdjustmentRequest,
  UpdateSeasonalAdjustmentNatsResponse,
  DeleteSeasonalAdjustmentRequest,
  DeleteSeasonalAdjustmentNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { mapSeasonalAdjustmentToContract, mapSeasonalAdjustmentsToContract } from '../common/contract-type-converters';

/**
 * NATS Controller for Seasonal Adjustments
 * Handles internal service communication via NATS
 */
@Controller()
export class SeasonalAdjustmentsNatsController {
  private readonly logger = new Logger(SeasonalAdjustmentsNatsController.name);

  constructor(private readonly service: SeasonalAdjustmentsService) {}

  @MessagePattern('pricing.seasonal-adjustments.findAll')
  async findAll(
    @Payload() data: FindAllSeasonalAdjustmentsRequest,
  ): Promise<FindAllSeasonalAdjustmentsNatsResponse> {
    try {
      this.logger.log(`NATS: Finding seasonal adjustments for hotel ${data.hotelId}`);

      const adjustments = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({ data: mapSeasonalAdjustmentsToContract(adjustments) });
    } catch (error) {
      this.logger.error(`NATS: Error finding seasonal adjustments: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.seasonal-adjustments.findById')
  async findById(@Payload() data: FindSeasonalAdjustmentByIdRequest): Promise<FindSeasonalAdjustmentByIdNatsResponse> {
    try {
      this.logger.log(`NATS: Finding seasonal adjustment ${data.id}`);

      const adjustment = await this.service.findById(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: mapSeasonalAdjustmentToContract(adjustment) });
    } catch (error) {
      this.logger.error(`NATS: Error finding seasonal adjustment: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.seasonal-adjustments.create')
  async create(@Payload() dto: CreateSeasonalAdjustmentRequest): Promise<CreateSeasonalAdjustmentNatsResponse> {
    try {
      this.logger.log(`NATS: Creating seasonal adjustment for room type ${dto.roomTypeId}`);

      const adjustment = await this.service.create(dto as any);

      return NatsResponseHelper.success({
        data: mapSeasonalAdjustmentToContract(adjustment),
        message: 'Seasonal adjustment created successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error creating seasonal adjustment: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.seasonal-adjustments.update')
  async update(
    @Payload() data: UpdateSeasonalAdjustmentRequest,
  ): Promise<UpdateSeasonalAdjustmentNatsResponse> {
    try {
      this.logger.log(`NATS: Updating seasonal adjustment ${data.id}`);

      const adjustment = await this.service.update(data.id, data.tenantId, data.dto as any);

      return NatsResponseHelper.success({
        data: mapSeasonalAdjustmentToContract(adjustment),
        message: 'Seasonal adjustment updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error updating seasonal adjustment: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.seasonal-adjustments.delete')
  async delete(@Payload() data: DeleteSeasonalAdjustmentRequest): Promise<DeleteSeasonalAdjustmentNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting seasonal adjustment ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return NatsResponseHelper.success({
        message: 'Seasonal adjustment deleted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error deleting seasonal adjustment: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
