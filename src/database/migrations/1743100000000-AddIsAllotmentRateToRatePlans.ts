import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsAllotmentRateToRatePlans1743100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE rate_plans ADD COLUMN IF NOT EXISTS is_allotment_rate boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE rate_plans DROP COLUMN IF EXISTS is_allotment_rate
    `);
  }
}
