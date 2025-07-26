import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RatesService } from './rates.service';

@Controller()
export class RatesNatsController {
  private readonly logger = new Logger(RatesNatsController.name);

  constructor(private readonly ratesService: RatesService) {}

  @MessagePattern('pricing.rates.get')
  async getRates(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.get`);
    return this.ratesService.getRates(data);
  }

  @MessagePattern('pricing.rates.calculate')
  async calculateRate(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.calculate`);
    return this.ratesService.calculateRate(data);
  }

  @MessagePattern('pricing.rates.update')
  async updateRate(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.update`);
    return this.ratesService.updateRate(data);
  }

  @MessagePattern('pricing.rates.sync')
  async syncRates(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.sync`);
    return this.ratesService.syncRates(data);
  }

  @MessagePattern('pricing.rates.getById')
  async getRateById(@Payload() data: { id: string; tenantId: string }) {
    this.logger.log(`Received NATS message: pricing.rates.getById`);
    return this.ratesService.getRateById(data.id, data.tenantId);
  }

  @MessagePattern('pricing.rates.create')
  async createRate(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.create`);
    return this.ratesService.createRate(data);
  }

  @MessagePattern('pricing.rates.updateById')
  async updateRateById(@Payload() data: { id: string; updateData: any }) {
    this.logger.log(`Received NATS message: pricing.rates.updateById`);
    return this.ratesService.updateRateById(data.id, data.updateData);
  }

  @MessagePattern('pricing.rates.delete')
  async deleteRate(@Payload() data: { id: string; tenantId: string }) {
    this.logger.log(`Received NATS message: pricing.rates.delete`);
    return this.ratesService.deleteRate(data.id, data.tenantId);
  }

  @MessagePattern('pricing.rates.getByRoomType')
  async getRatesByRoomType(@Payload() data: { roomTypeId: string; query: any }) {
    this.logger.log(`Received NATS message: pricing.rates.getByRoomType`);
    return this.ratesService.getRatesByRoomType(data.roomTypeId, data.query);
  }

  @MessagePattern('pricing.rates.bulk.create')
  async createBulkRates(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.bulk.create`);
    return this.ratesService.createBulkRates(data);
  }

  @MessagePattern('pricing.rates.bulk.update')
  async updateBulkRates(@Payload() data: any) {
    this.logger.log(`Received NATS message: pricing.rates.bulk.update`);
    return this.ratesService.updateBulkRates(data);
  }

  @MessagePattern('pricing.rates.dynamic.calculate')
  async calculateDynamicRate(@Payload() data: {
    tenantId: string;
    hotelId: string;
    roomTypeId: string;
    checkIn: string;
    checkOut: string;
    guests?: number;
  }) {
    this.logger.log(`Received NATS message: pricing.rates.dynamic.calculate`);
    return this.ratesService.calculateDynamicRate(
      data.tenantId,
      data.hotelId,
      data.roomTypeId,
      data.checkIn,
      data.checkOut,
      data.guests || 1
    );
  }
}