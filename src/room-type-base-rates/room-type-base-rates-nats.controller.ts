import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RoomTypeBaseRatesService } from './room-type-base-rates.service';
import {
  FindAllRoomTypeBaseRatesRequest,
  FindAllRoomTypeBaseRatesNatsResponse,
  FindOneRoomTypeBaseRateRequest,
  FindOneRoomTypeBaseRateNatsResponse,
  UpsertRoomTypeBaseRateRequest,
  UpsertRoomTypeBaseRateNatsResponse,
  RemoveRoomTypeBaseRateRequest,
  RemoveRoomTypeBaseRateNatsResponse,
  BulkUpsertRoomTypeBaseRatesRequest,
  BulkUpsertRoomTypeBaseRatesNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { mapRoomTypeBaseRateToContract, mapRoomTypeBaseRatesToContract } from '../common/contract-type-converters';

/**
 * NATS Controller for RoomTypeBaseRates
 * Handles internal service communication via NATS
 */
@Controller()
export class RoomTypeBaseRatesNatsController {
  private readonly logger = new Logger(RoomTypeBaseRatesNatsController.name);

  constructor(private readonly service: RoomTypeBaseRatesService) {}

  @MessagePattern('pricing.room-type-base-rates.findAll')
  async findAll(@Payload() data: FindAllRoomTypeBaseRatesRequest): Promise<FindAllRoomTypeBaseRatesNatsResponse> {
    try {
      this.logger.log(`NATS: Finding all room type base rates for hotel ${data.hotelId}`);

      const rates = await this.service.findAll(data.tenantId, data.hotelId);

      return NatsResponseHelper.success({ data: mapRoomTypeBaseRatesToContract(rates) });
    } catch (error) {
      this.logger.error(`NATS: Error finding room type base rates: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.room-type-base-rates.findOne')
  async findOne(@Payload() data: FindOneRoomTypeBaseRateRequest): Promise<FindOneRoomTypeBaseRateNatsResponse> {
    try {
      this.logger.log(`NATS: Finding base rate for room type ${data.roomTypeId}`);

      const rate = await this.service.findOne(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({ data: mapRoomTypeBaseRateToContract(rate) });
    } catch (error) {
      this.logger.error(`NATS: Error finding base rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.room-type-base-rates.upsert')
  async upsert(
    @Payload() data: UpsertRoomTypeBaseRateRequest,
  ): Promise<UpsertRoomTypeBaseRateNatsResponse> {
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

      return NatsResponseHelper.success({
        data: mapRoomTypeBaseRateToContract(rate),
        message: 'Base rate upserted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error upserting base rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.room-type-base-rates.remove')
  async remove(@Payload() data: RemoveRoomTypeBaseRateRequest): Promise<RemoveRoomTypeBaseRateNatsResponse> {
    try {
      this.logger.log(`NATS: Removing base rate for room type ${data.roomTypeId}`);

      await this.service.remove(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({
        message: 'Base rate removed successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error removing base rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.room-type-base-rates.bulkUpsert')
  async bulkUpsert(
    @Payload() data: BulkUpsertRoomTypeBaseRatesRequest,
  ): Promise<BulkUpsertRoomTypeBaseRatesNatsResponse> {
    try {
      this.logger.log(`NATS: Bulk upserting ${data.rates.length} base rates`);

      const rates = await this.service.bulkUpsert(data.tenantId, data.hotelId, data.rates);

      return NatsResponseHelper.success({
        data: mapRoomTypeBaseRatesToContract(rates),
        message: `${rates.length} base rates upserted successfully`,
      });
    } catch (error) {
      this.logger.error(`NATS: Error bulk upserting base rates: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
