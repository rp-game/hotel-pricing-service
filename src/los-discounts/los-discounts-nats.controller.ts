import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { LosDiscountsService } from './los-discounts.service';
import { CreateLosDiscountDto } from './dto/create-los-discount.dto';
import { UpdateLosDiscountDto } from './dto/update-los-discount.dto';

@Controller()
export class LosDiscountsNatsController {
  private readonly logger = new Logger(LosDiscountsNatsController.name);

  constructor(private readonly service: LosDiscountsService) {}

  @MessagePattern('pricing.los-discounts.findAll')
  async findAll(@Payload() data: { tenantId: string; hotelId: string; roomTypeId?: string }) {
    try {
      this.logger.log(`NATS: Finding LOS discounts for hotel ${data.hotelId}`);

      const discounts = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return {
        success: true,
        data: discounts,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding LOS discounts: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.los-discounts.findById')
  async findById(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Finding LOS discount ${data.id}`);

      const discount = await this.service.findById(data.id, data.tenantId);

      return {
        success: true,
        data: discount,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding LOS discount: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.los-discounts.create')
  async create(@Payload() dto: CreateLosDiscountDto) {
    try {
      this.logger.log(`NATS: Creating LOS discount for ${dto.minNights} nights`);

      const discount = await this.service.create(dto);

      return {
        success: true,
        data: discount,
        message: 'LOS discount created successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error creating LOS discount: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.los-discounts.update')
  async update(@Payload() data: { id: string; tenantId: string } & UpdateLosDiscountDto) {
    try {
      this.logger.log(`NATS: Updating LOS discount ${data.id}`);

      const { id, tenantId, ...updateDto } = data;
      const discount = await this.service.update(id, tenantId, updateDto);

      return {
        success: true,
        data: discount,
        message: 'LOS discount updated successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating LOS discount: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.los-discounts.delete')
  async delete(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Deleting LOS discount ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return {
        success: true,
        message: 'LOS discount deleted successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error deleting LOS discount: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
