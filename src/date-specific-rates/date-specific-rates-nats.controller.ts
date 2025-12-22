import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DateSpecificRatesService } from './date-specific-rates.service';
import { CreateDateRateDto } from './dto/create-date-rate.dto';
import { BulkCreateDateRatesDto } from './dto/bulk-create-date-rates.dto';
import {
  FindAllDateRatesRequest,
  FindAllDateRatesNatsResponse,
  FindDateRateByIdRequest,
  FindDateRateByIdNatsResponse,
  FindDateRateCalendarRequest,
  FindDateRateCalendarNatsResponse,
  CreateSpecificDateRateRequest,
  CreateSpecificDateRateNatsResponse,
  BulkCreateSpecificDateRatesRequest,
  BulkCreateSpecificDateRatesNatsResponse,
  UpdateDateRateRequest,
  UpdateDateRateNatsResponse,
  DeleteDateRateRequest,
  DeleteDateRateNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import {
  mapSpecificDateRateToContract,
  mapSpecificDateRatesToContract,
  mapDateRateCalendarToContract
} from '../common/contract-type-converters';

@Controller()
export class DateSpecificRatesNatsController {
  private readonly logger = new Logger(DateSpecificRatesNatsController.name);

  constructor(private readonly service: DateSpecificRatesService) {}

  @MessagePattern('pricing.date-rates.findAll')
  async findAll(@Payload() data: FindAllDateRatesRequest): Promise<FindAllDateRatesNatsResponse> {
    try {
      this.logger.log(`NATS: Finding date-specific rates for hotel ${data.hotelId}`);

      const rates = await this.service.findAll(data.tenantId, data.hotelId, data.roomTypeId);

      return NatsResponseHelper.success({ data: mapSpecificDateRatesToContract(rates) });
    } catch (error) {
      this.logger.error(`NATS: Error finding date-specific rates: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.findById')
  async findById(@Payload() data: FindDateRateByIdRequest): Promise<FindDateRateByIdNatsResponse> {
    try {
      this.logger.log(`NATS: Finding date-specific rate ${data.id}`);

      const rate = await this.service.findById(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: mapSpecificDateRateToContract(rate) });
    } catch (error) {
      this.logger.error(`NATS: Error finding date-specific rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.findCalendar')
  async findCalendar(
    @Payload() data: FindDateRateCalendarRequest,
  ): Promise<FindDateRateCalendarNatsResponse> {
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

      const contractCalendar = mapDateRateCalendarToContract(
        data.roomTypeId,
        data.startDate,
        data.endDate,
        calendar
      );

      return NatsResponseHelper.success({ data: contractCalendar });
    } catch (error) {
      this.logger.error(`NATS: Error finding calendar: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.create')
  async create(@Payload() dto: CreateSpecificDateRateRequest): Promise<CreateSpecificDateRateNatsResponse> {
    try {
      this.logger.log(`NATS: Creating date-specific rate for ${dto.date}`);

      const rate = await this.service.create(dto);

      return NatsResponseHelper.success({
        data: mapSpecificDateRateToContract(rate),
        message: 'Date-specific rate created successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error creating date-specific rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.bulkCreate')
  async bulkCreate(@Payload() dto: BulkCreateSpecificDateRatesRequest): Promise<BulkCreateSpecificDateRatesNatsResponse> {
    try {
      this.logger.log(`NATS: Bulk creating ${dto.rates.length} date-specific rates`);

      const result = await this.service.bulkCreate(dto);

      return NatsResponseHelper.success({
        data: {
          created: result.created,
          dates: result.dates,
          skipped: 0,
          errors: []
        },
        message: `${result.created} date-specific rates created successfully`,
      });
    } catch (error) {
      this.logger.error(`NATS: Error bulk creating date-specific rates: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.update')
  async update(
    @Payload() data: UpdateDateRateRequest,
  ): Promise<UpdateDateRateNatsResponse> {
    try {
      this.logger.log(`NATS: Updating date-specific rate ${data.id}`);

      const { id, tenantId, ...updateData } = data;
      const rate = await this.service.update(id, tenantId, updateData);

      return NatsResponseHelper.success({
        data: mapSpecificDateRateToContract(rate),
        message: 'Date-specific rate updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error updating date-specific rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.date-rates.delete')
  async delete(@Payload() data: DeleteDateRateRequest): Promise<DeleteDateRateNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting date-specific rate ${data.id}`);

      await this.service.delete(data.id, data.tenantId);

      return NatsResponseHelper.success({
        message: 'Date-specific rate deleted successfully',
      });
    } catch (error) {
      this.logger.error(`NATS: Error deleting date-specific rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
