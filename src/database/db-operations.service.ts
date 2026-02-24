import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PricingSeeder } from './seeders/pricing.seeder';

export enum DbOperation {
  MIGRATE = 'migrate',
  SEED = 'seed',
  MIGRATE_AND_SEED = 'migrate_and_seed',
}

export interface DbOperationResult {
  success: boolean;
  message: string;
  details?: Record<string, any>;
}

@Injectable()
export class DbOperationsService {
  private readonly logger = new Logger(DbOperationsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly pricingSeeder: PricingSeeder,
  ) {}

  async execute(
    operation: DbOperation,
    options?: { reset?: boolean },
  ): Promise<DbOperationResult> {
    this.logger.log(`Executing ${operation} operation with options:`, JSON.stringify(options));

    try {
      switch (operation) {
        case DbOperation.MIGRATE:
          return await this.executeMigrations();
        case DbOperation.SEED:
          return await this.executeSeeding(options);
        case DbOperation.MIGRATE_AND_SEED:
          return await this.executeMigrationsAndSeeding(options);
        default:
          return { success: false, message: `Unknown operation: ${operation}` };
      }
    } catch (error) {
      this.logger.error(`Error executing ${operation}:`, error);
      return {
        success: false,
        message: `Failed to execute ${operation}: ${error.message}`,
        details: { error: error.message },
      };
    }
  }

  private async executeMigrations(): Promise<DbOperationResult> {
    try {
      this.logger.log('Running database migrations...');
      const migrations = await this.dataSource.runMigrations();
      return {
        success: true,
        message: `Successfully executed ${migrations.length} migrations`,
        details: { migrationsCount: migrations.length },
      };
    } catch (error) {
      if (error.message?.includes('No migrations are pending')) {
        return { success: true, message: 'No pending migrations to execute' };
      }
      throw error;
    }
  }

  private async executeSeeding(options?: { reset?: boolean }): Promise<DbOperationResult> {
    try {
      this.logger.log('Starting database seeding...');
      await this.pricingSeeder.run(options);
      return { success: true, message: 'Database seeding completed successfully' };
    } catch (error) {
      throw error;
    }
  }

  private async executeMigrationsAndSeeding(options?: { reset?: boolean }): Promise<DbOperationResult> {
    try {
      const migrationsResult = await this.executeMigrations();
      if (!migrationsResult.success) return migrationsResult;
      const seedingResult = await this.executeSeeding(options);
      if (!seedingResult.success) return seedingResult;
      return {
        success: true,
        message: 'Migrations and seeding completed successfully',
        details: { migrations: migrationsResult.details, seeding: seedingResult.details },
      };
    } catch (error) {
      throw error;
    }
  }
}
