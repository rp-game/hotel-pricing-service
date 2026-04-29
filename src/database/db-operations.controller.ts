import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DbOperationsService, DbOperation } from './db-operations.service';
import { HotelDeleteService } from './hotel-delete.service';

@Controller()
export class DbOperationsController {
  private readonly logger = new Logger(DbOperationsController.name);

  constructor(
    private readonly dbOperationsService: DbOperationsService,
    private readonly hotelDeleteService: HotelDeleteService,
  ) {}

  @MessagePattern('pricing-service.db.migrate')
  async handleMigrate(@Payload() payload: { operation: string; reset?: boolean }) {
    this.logger.log('Received migrate message:', payload);
    return this.dbOperationsService.execute(DbOperation.MIGRATE, payload);
  }

  @MessagePattern('pricing-service.db.seed')
  async handleSeed(@Payload() payload: { operation: string; reset?: boolean }) {
    this.logger.log('Received seed message:', payload);
    return this.dbOperationsService.execute(DbOperation.SEED, payload);
  }

  @MessagePattern('pricing-service.db.migrate_and_seed')
  async handleMigrateAndSeed(@Payload() payload: { operation: string; reset?: boolean }) {
    this.logger.log('Received migrate_and_seed message:', payload);
    return this.dbOperationsService.execute(DbOperation.MIGRATE_AND_SEED, payload);
  }

  @MessagePattern('pricing-service.db.reset')
  async handleReset(@Payload() payload: { operation: string }) {
    this.logger.log('Received reset message:', payload);
    return this.dbOperationsService.execute(DbOperation.RESET);
  }

  @MessagePattern('pricing-service.db.reset_and_seed')
  async handleResetAndSeed(@Payload() payload: { operation: string; reset?: boolean }) {
    this.logger.log('Received reset_and_seed message:', payload);
    return this.dbOperationsService.execute(DbOperation.RESET_AND_SEED, payload);
  }

  @MessagePattern('pricing-service.hotel.delete')
  async handleHotelDelete(@Payload() payload: { hotelId: string; tenantId: string }) {
    try {
      const deletedCount = await this.hotelDeleteService.deleteByHotel(payload.hotelId);
      return { success: true, hotelId: payload.hotelId, deletedCount };
    } catch (e) {
      return { success: false, hotelId: payload.hotelId, deletedCount: 0, error: e.message };
    }
  }

}
