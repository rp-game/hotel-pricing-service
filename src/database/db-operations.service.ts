import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PricingSeeder } from './seeders/pricing.seeder';

export enum DbOperation {
  MIGRATE = 'migrate',
  SEED = 'seed',
  MIGRATE_AND_SEED = 'migrate_and_seed',
  RESET = 'reset',
  RESET_AND_SEED = 'reset_and_seed',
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
        case DbOperation.RESET:
          return await this.executeReset();
        case DbOperation.RESET_AND_SEED:
          return await this.executeResetAndSeed(options);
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

  private async executeReset(): Promise<DbOperationResult> {
    this.logger.log('Dropping all tables, functions, sequences, types...');
    await this.dataSource.query(`
      DO $$ DECLARE r RECORD; BEGIN
        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
          EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
        END LOOP;
      END $$;
    `);
    await this.dataSource.query(`
      DO $$ DECLARE r RECORD; BEGIN
        FOR r IN (SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema = 'public') LOOP
          EXECUTE 'DROP SEQUENCE IF EXISTS ' || quote_ident(r.sequence_name) || ' CASCADE';
        END LOOP;
      END $$;
    `);
    await this.dataSource.query(`
      DO $$ DECLARE r RECORD; BEGIN
        FOR r IN (
          SELECT p.oid::regprocedure::text AS func_sig
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND NOT EXISTS (
              SELECT 1 FROM pg_depend d
              JOIN pg_extension e ON e.oid = d.refobjid
              WHERE d.objid = p.oid AND d.deptype = 'e'
            )
        ) LOOP
          EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_sig || ' CASCADE';
        END LOOP;
      END $$;
    `);
    await this.dataSource.query(`
      DO $$ DECLARE r RECORD; BEGIN
        FOR r IN (
          SELECT t.typname FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE n.nspname = 'public' AND t.typtype = 'e'
        ) LOOP
          EXECUTE 'DROP TYPE IF EXISTS ' || quote_ident(r.typname) || ' CASCADE';
        END LOOP;
      END $$;
    `);
    return { success: true, message: 'Database reset completed successfully' };
  }

  private async executeResetAndSeed(options?: { reset?: boolean }): Promise<DbOperationResult> {
    const resetResult = await this.executeReset();
    if (!resetResult.success) return resetResult;
    const migrationsResult = await this.executeMigrations();
    if (!migrationsResult.success) return migrationsResult;
    return await this.executeSeeding(options);
  }

}
