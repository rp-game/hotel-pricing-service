import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDepositPercent1710000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE rate_plans
          ADD COLUMN IF NOT EXISTS deposit_percent int;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE rate_plans
          DROP COLUMN IF EXISTS deposit_percent;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }
}
