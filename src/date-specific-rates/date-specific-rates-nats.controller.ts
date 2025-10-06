import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DateSpecificRatesService } from './date-specific-rates.service';
import { CreateDateRateDto } from './dto/create-date-rate.dto';
import { BulkCreateDateRatesDto } from './dto/bulk-create-date-rates.dto';

@Controller()
export class DateSpecificRatesNatsController {
  private readonly logger = new Logger(DateSpecificRatesNatsController.name);

  constructor(private readonly service: DateSpecificRatesService) {}

  @MessagePattern('pricing.date-rates.findAll')
  async findAll(@Payload() data: { tenantId: string; hotelId: string; roomTypeId?: string }) {
    try {
      this.logger.log(`NATS: Finding date-specific rates for hotel ${data.hotelId}`);

      const rates = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return {
        success: true,
        data: rates,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding date-specific rates: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.findById')
  async findById(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Finding date-specific rate ${data.id}`);

      const rate = await this.service.findById(data.id, data.tenantId);

      return {
        success: true,
        data: rate,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding date-specific rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.findCalendar')
  async findCalendar(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      roomTypeId: string;
      startDate: string;
      endDate: string;
    },
  ) {
    try {
      this.logger.log(
        `NATS: Finding calendar for room type ${data.roomTypeId} from ${data.startDate} to ${data.endDate}`,
      );

      const calendar = await this.service.findCalendar(
        data.tenantId,
        data.hotelId,
        data.roomTypeId,
        data.startDate,
        data.endDate,
      );

      return {
        success: true,
        data: calendar,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding calendar: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.create')
  async create(@Payload() dto: CreateDateRateDto) {
    try {
      this.logger.log(`NATS: Creating date-specific rate for ${dto.date}`);

      const rate = await this.service.create(dto);

      return {
        success: true,
        data: rate,
        message: 'Date-specific rate created successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error creating date-specific rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.bulkCreate')
  async bulkCreate(@Payload() dto: BulkCreateDateRatesDto) {
    try {
      this.logger.log(`NATS: Bulk creating ${dto.rates.length} date-specific rates`);

      const result = await this.service.bulkCreate(dto);

      return {
        success: true,
        data: result,
        message: `${result.created} date-specific rates created successfully`,
      };
    } catch (error) {
      this.logger.error(`NATS: Error bulk creating date-specific rates: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.update')
  async update(
    @Payload()
    data: {
      id: string;
      tenantId: string;
      rate?: number;
      notes?: string;
      isActive?: boolean;
    },
  ) {
    try {
      this.logger.log(`NATS: Updating date-specific rate ${data.id}`);

      const { id, tenantId, ...updateData } = data;
      const rate = await this.service.update(id, tenantId, updateData);

      return {
        success: true,
        data: rate,
        message: 'Date-specific rate updated successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating date-specific rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.date-rates.delete')
  async delete(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Deleting date-specific rate ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return {
        success: true,
        message: 'Date-specific rate deleted successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error deleting date-specific rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
