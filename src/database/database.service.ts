import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

@Injectable()
export class DatabaseService {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(
    private dataSource: DataSource,
    private configService: ConfigService,
  ) {
    this.logger.log(`Database connection established to ${this.getDatabaseInfo()}`);
  }

  /**
   * Get database connection status
   * @returns Connection status
   */
  getStatus() {
    return {
      isConnected: this.dataSource.isInitialized,
      database: this.getDatabaseInfo(),
    };
  }

  /**
   * Get database information
   * @returns Database information
   */
  private getDatabaseInfo(): string {
    const host = this.configService.get('DB_HOST', 'localhost');
    const port = this.configService.get('DB_PORT', 5432);
    const database = this.configService.get('DB_DATABASE', 'pricing_service');
    return `${host}:${port}/${database}`;
  }

  /**
   * Get database connection
   * @returns Database connection
   */
  getDataSource(): DataSource {
    return this.dataSource;
  }

  /**
   * Run a transaction
   * @param runInTransaction Function to run in transaction
   * @returns Result of transaction
   */
  async runTransaction<T>(runInTransaction: (entityManager) => Promise<T>): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const result = await runInTransaction(queryRunner.manager);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      this.logger.error(`Transaction failed: ${error.message}`);
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
