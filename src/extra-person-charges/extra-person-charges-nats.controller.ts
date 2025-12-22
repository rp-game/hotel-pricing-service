import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ExtraPersonChargesService } from './extra-person-charges.service';
import { CreateExtraPersonChargeDto } from './dto/create-extra-person-charge.dto';
import { UpdateExtraPersonChargeDto } from './dto/update-extra-person-charge.dto';
import {
  FindAllExtraPersonChargesRequest,
  FindAllExtraPersonChargesNatsResponse,
  FindExtraPersonChargeByIdRequest,
  FindExtraPersonChargeByIdNatsResponse,
  CreateExtraPersonChargeRequest,
  CreateExtraPersonChargeNatsResponse,
  UpdateExtraPersonChargeRequest,
  UpdateExtraPersonChargeNatsResponse,
  DeleteExtraPersonChargeRequest,
  DeleteExtraPersonChargeNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { convertDatesToISO, convertArrayDatesToISO } from '../common/contract-type-converters';

@Controller()
export class ExtraPersonChargesNatsController {
  private readonly logger = new Logger(ExtraPersonChargesNatsController.name);

  constructor(private readonly service: ExtraPersonChargesService) {}

  @MessagePattern('pricing.extra-person-charges.findAll')
  async findAll(@Payload() data: FindAllExtraPersonChargesRequest): Promise<FindAllExtraPersonChargesNatsResponse> {
    try {
      this.logger.log(`NATS: Finding extra person charges for hotel ${data.hotelId}`);

      const charges = await this.service.findAll(data.tenantId, data.hotelId);

      return NatsResponseHelper.success({ data: convertArrayDatesToISO(charges) });
    } catch (error) {
      this.logger.error(`NATS: Error finding extra person charges: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.extra-person-charges.findById')
  async findById(@Payload() data: FindExtraPersonChargeByIdRequest): Promise<FindExtraPersonChargeByIdNatsResponse> {
    try {
      this.logger.log(`NATS: Finding extra person charge ${data.id}`);

      const charge = await this.service.findById(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: convertDatesToISO(charge) });
    } catch (error) {
      this.logger.error(`NATS: Error finding extra person charge: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.extra-person-charges.create')
  async create(@Payload() dto: CreateExtraPersonChargeRequest): Promise<CreateExtraPersonChargeNatsResponse> {
    try {
      this.logger.log(`NATS: Creating extra person charge for room type ${dto.roomTypeId}`);

      const charge = await this.service.create(dto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(charge),
        message: 'Extra person charge created successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error creating extra person charge: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.extra-person-charges.update')
  async update(@Payload() data: UpdateExtraPersonChargeRequest): Promise<UpdateExtraPersonChargeNatsResponse> {
    try {
      this.logger.log(`NATS: Updating extra person charge ${data.id}`);

      const { id, tenantId, ...updateDto } = data;
      const charge = await this.service.update(id, tenantId, updateDto);

      return NatsResponseHelper.success({
        data: convertDatesToISO(charge),
        message: 'Extra person charge updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error updating extra person charge: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.extra-person-charges.delete')
  async delete(@Payload() data: DeleteExtraPersonChargeRequest): Promise<DeleteExtraPersonChargeNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting extra person charge ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return NatsResponseHelper.success({
        message: 'Extra person charge deleted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error deleting extra person charge: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
