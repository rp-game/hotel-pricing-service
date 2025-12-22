import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { LosDiscountsService } from './los-discounts.service';
import { CreateLosDiscountDto } from './dto/create-los-discount.dto';
import { UpdateLosDiscountDto } from './dto/update-los-discount.dto';
import {
  FindAllLosDiscountsRequest,
  FindAllLosDiscountsNatsResponse,
  FindLosDiscountByIdRequest,
  FindLosDiscountByIdNatsResponse,
  CreateLosDiscountRequest,
  CreateLosDiscountNatsResponse,
  UpdateLosDiscountRequest,
  UpdateLosDiscountNatsResponse,
  DeleteLosDiscountRequest,
  DeleteLosDiscountNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { convertDatesToISO, convertArrayDatesToISO } from '../common/contract-type-converters';

@Controller()
export class LosDiscountsNatsController {
  private readonly logger = new Logger(LosDiscountsNatsController.name);

  constructor(private readonly service: LosDiscountsService) {}

  @MessagePattern('pricing.los-discounts.findAll')
  async findAll(@Payload() data: FindAllLosDiscountsRequest): Promise<FindAllLosDiscountsNatsResponse> {
    try {
      this.logger.log(`NATS: Finding LOS discounts for hotel ${data.hotelId}`);

      const discounts = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({ data: convertArrayDatesToISO(discounts) });
    } catch (error) {
      this.logger.error(`NATS: Error finding LOS discounts: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.los-discounts.findById')
  async findById(@Payload() data: FindLosDiscountByIdRequest): Promise<FindLosDiscountByIdNatsResponse> {
    try {
      this.logger.log(`NATS: Finding LOS discount ${data.id}`);

      const discount = await this.service.findById(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: convertDatesToISO(discount) });
    } catch (error) {
      this.logger.error(`NATS: Error finding LOS discount: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.los-discounts.create')
  async create(@Payload() dto: CreateLosDiscountRequest): Promise<CreateLosDiscountNatsResponse> {
    try {
      this.logger.log(`NATS: Creating LOS discount for ${dto.minNights} nights`);

      const discount = await this.service.create(dto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(discount),
        message: 'LOS discount created successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error creating LOS discount: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.los-discounts.update')
  async update(@Payload() data: UpdateLosDiscountRequest): Promise<UpdateLosDiscountNatsResponse> {
    try {
      this.logger.log(`NATS: Updating LOS discount ${data.id}`);

      const { id, tenantId, ...updateDto } = data;
      const discount = await this.service.update(id, tenantId, updateDto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(discount),
        message: 'LOS discount updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error updating LOS discount: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.los-discounts.delete')
  async delete(@Payload() data: DeleteLosDiscountRequest): Promise<DeleteLosDiscountNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting LOS discount ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return NatsResponseHelper.success({
        message: 'LOS discount deleted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error deleting LOS discount: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
