import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RoomTypeBaseRatesService } from './room-type-base-rates.service';

/**
 * NATS Controller for RoomTypeBaseRates
 * Handles internal service communication via NATS
 */
@Controller()
export class RoomTypeBaseRatesNatsController {
  private readonly logger = new Logger(RoomTypeBaseRatesNatsController.name);

  constructor(private readonly service: RoomTypeBaseRatesService) {}

  @MessagePattern('pricing.room-type-base-rates.findAll')
  async findAll(@Payload() data: { tenantId: string; hotelId: string }) {
    try {
      this.logger.log(`NATS: Finding all room type base rates for hotel ${data.hotelId}`);

      const rates = await this.service.findAll(data.tenantId, data.hotelId);

      return {
        success: true,
        data: rates,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding room type base rates: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.room-type-base-rates.findOne')
  async findOne(@Payload() data: { tenantId: string; hotelId: string; roomTypeId: string }) {
    try {
      this.logger.log(`NATS: Finding base rate for room type ${data.roomTypeId}`);

      const rate = await this.service.findOne(data.tenantId, data.hotelId, data.roomTypeId);

      return {
        success: true,
        data: rate,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding base rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.room-type-base-rates.upsert')
  async upsert(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      roomTypeId: string;
      baseRate: number;
      weekdayRate?: number;
      weekendRate?: number;
      useWeekdayWeekend?: boolean;
      hourlyRate?: number;
      currency?: string;
      isActive?: boolean;
    },
  ) {
    try {
      this.logger.log(`NATS: Upserting base rate for room type ${data.roomTypeId}`);

      const rate = await this.service.upsert(data.tenantId, data.hotelId, data.roomTypeId, {
        baseRate: data.baseRate,
        weekdayRate: data.weekdayRate,
        weekendRate: data.weekendRate,
        useWeekdayWeekend: data.useWeekdayWeekend,
        hourlyRate: data.hourlyRate,
        currency: data.currency,
        isActive: data.isActive,
      });

      return {
        success: true,
        data: rate,
        message: 'Base rate upserted successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error upserting base rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.room-type-base-rates.remove')
  async remove(@Payload() data: { tenantId: string; hotelId: string; roomTypeId: string }) {
    try {
      this.logger.log(`NATS: Removing base rate for room type ${data.roomTypeId}`);

      await this.service.remove(data.tenantId, data.hotelId, data.roomTypeId);

      return {
        success: true,
        message: 'Base rate removed successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error removing base rate: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.room-type-base-rates.bulkUpsert')
  async bulkUpsert(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      rates: Array<{ roomTypeId: string; baseRate: number; currency?: string }>;
    },
  ) {
    try {
      this.logger.log(`NATS: Bulk upserting ${data.rates.length} base rates`);

      const rates = await this.service.bulkUpsert(data.tenantId, data.hotelId, data.rates);

      return {
        success: true,
        data: rates,
        message: `${rates.length} base rates upserted successfully`,
      };
    } catch (error) {
      this.logger.error(`NATS: Error bulk upserting base rates: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
