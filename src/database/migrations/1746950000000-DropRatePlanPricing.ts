import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drop legacy rate_plan_pricing table (Phase B teardown).
 * Layer 1 pricing is now room_type_weekly_pricing + room_type_base_rates.
 * Greenfield: data is discarded.
 */
export class DropRatePlanPricing1746950000000 implements MigrationInterface {
  name = 'DropRatePlanPricing1746950000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop FK on channel_rate_overrides → rate_plan_pricing if present.
    await queryRunner.query(`
      DO $$
      DECLARE r RECORD;
      BEGIN
        FOR r IN
          SELECT conname FROM pg_constraint
          WHERE conrelid = 'channel_rate_overrides'::regclass
            AND confrelid = 'rate_plan_pricing'::regclass
        LOOP
          EXECUTE format('ALTER TABLE channel_rate_overrides DROP CONSTRAINT %I', r.conname);
        END LOOP;
      EXCEPTION WHEN undefined_table THEN NULL;
      END$$;
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_pricing" CASCADE`);
  }

  public async down(_qr: QueryRunner): Promise<void> {
    // Greenfield drop — no down migration provided.
  }
}
