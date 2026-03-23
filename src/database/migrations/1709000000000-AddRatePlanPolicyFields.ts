import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRatePlanPolicyFields1709000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE rate_plans
          ADD COLUMN IF NOT EXISTS cancellation_policy jsonb,
          ADD COLUMN IF NOT EXISTS meal_plan varchar(50),
          ADD COLUMN IF NOT EXISTS payment_type varchar(50);
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE rate_plans
          DROP COLUMN IF EXISTS cancellation_policy,
          DROP COLUMN IF EXISTS meal_plan,
          DROP COLUMN IF EXISTS payment_type;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }
}
