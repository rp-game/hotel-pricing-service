import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ExtraPersonChargesService } from './extra-person-charges.service';
import { CreateExtraPersonChargeDto } from './dto/create-extra-person-charge.dto';
import { UpdateExtraPersonChargeDto } from './dto/update-extra-person-charge.dto';

@Controller()
export class ExtraPersonChargesNatsController {
  private readonly logger = new Logger(ExtraPersonChargesNatsController.name);

  constructor(private readonly service: ExtraPersonChargesService) {}

  @MessagePattern('pricing.extra-person-charges.findAll')
  async findAll(@Payload() data: { tenantId: string; hotelId: string }) {
    try {
      this.logger.log(`NATS: Finding extra person charges for hotel ${data.hotelId}`);

      const charges = await this.service.findAll(data.tenantId, data.hotelId);

      return {
        success: true,
        data: charges,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding extra person charges: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.extra-person-charges.findById')
  async findById(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Finding extra person charge ${data.id}`);

      const charge = await this.service.findById(data.id, data.tenantId);

      return {
        success: true,
        data: charge,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding extra person charge: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.extra-person-charges.create')
  async create(@Payload() dto: CreateExtraPersonChargeDto) {
    try {
      this.logger.log(`NATS: Creating extra person charge for room type ${dto.roomTypeId}`);

      const charge = await this.service.create(dto);

      return {
        success: true,
        data: charge,
        message: 'Extra person charge created successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error creating extra person charge: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.extra-person-charges.update')
  async update(@Payload() data: { id: string; tenantId: string } & UpdateExtraPersonChargeDto) {
    try {
      this.logger.log(`NATS: Updating extra person charge ${data.id}`);

      const { id, tenantId, ...updateDto } = data;
      const charge = await this.service.update(id, tenantId, updateDto);

      return {
        success: true,
        data: charge,
        message: 'Extra person charge updated successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating extra person charge: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.extra-person-charges.delete')
  async delete(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Deleting extra person charge ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return {
        success: true,
        message: 'Extra person charge deleted successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error deleting extra person charge: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
