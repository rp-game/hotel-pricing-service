import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export abstract class BaseSeeder {
  protected readonly logger = new Logger(this.constructor.name);

  constructor(protected readonly dataSource: DataSource) {}

  abstract run(): Promise<void>;

  protected async checkExisting(entityName: string, repository: any): Promise<boolean> {
    const count = await repository.count();
    if (count > 0) {
      this.logger.log(`⏭️ Skipping ${entityName}: ${count} records already exist`);
      return true;
    }
    return false;
  }

  protected logStart(entityName: string): void {
    this.logger.log(`🌱 Seeding ${entityName}...`);
  }

  protected logComplete(entityName: string, count: number): void {
    this.logger.log(`✅ Seeded ${count} ${entityName} successfully`);
  }
}