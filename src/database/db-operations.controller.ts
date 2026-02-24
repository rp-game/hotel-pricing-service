import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DbOperationsService, DbOperation } from './db-operations.service';

@Controller()
export class DbOperationsController {
  private readonly logger = new Logger(DbOperationsController.name);

  constructor(private readonly dbOperationsService: DbOperationsService) {}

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
}
