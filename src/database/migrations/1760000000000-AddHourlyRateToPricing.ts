import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHourlyRateToPricing1760000000000 implements MigrationInterface {
  name = 'AddHourlyRateToPricing1760000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add hourly_rate column to room_type_base_rates table
    await queryRunner.query(`
      ALTER TABLE "room_type_base_rates"
      ADD COLUMN "hourly_rate" DECIMAL(10, 2) NULL
    `);

    // Add index for querying by hourly_rate
    await queryRunner.query(`
      CREATE INDEX "IDX_room_type_base_rates_hourly_rate" ON "room_type_base_rates" ("hourly_rate")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_room_type_base_rates_hourly_rate"
    `);

    // Drop column
    await queryRunner.query(`
      ALTER TABLE "room_type_base_rates"
      DROP COLUMN "hourly_rate"
    `);
  }
}
