import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Add `source` column ('cron' | 'manual') to rate_plan_pricing.
 * Cron skips rows with source='manual' to preserve hotelier overrides.
 *
 * Also rebuild uniq index as partial (WHERE is_active = true) to allow
 * soft-deleted rows to coexist with active replacements at same start_date.
 */
export class AddSourceColumnToRatePlanPricing1746800000000 implements MigrationInterface {
  name = 'AddSourceColumnToRatePlanPricing1746800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "rate_plan_pricing"
      ADD COLUMN IF NOT EXISTS "source" varchar(16) NOT NULL DEFAULT 'cron'
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_pricing_source"
      ON "rate_plan_pricing" ("source") WHERE "is_active" = true
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_rate_plan_pricing_plan_room_start"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_rate_plan_pricing_plan_room_start_active"
      ON "rate_plan_pricing" ("rate_plan_id", "room_type_id", "start_date")
      WHERE "is_active" = true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_rate_plan_pricing_plan_room_start_active"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_rate_plan_pricing_plan_room_start"
      ON "rate_plan_pricing" ("rate_plan_id", "room_type_id", "start_date")
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_pricing_source"`);
    await queryRunner.query(`ALTER TABLE "rate_plan_pricing" DROP COLUMN IF EXISTS "source"`);
  }
}
