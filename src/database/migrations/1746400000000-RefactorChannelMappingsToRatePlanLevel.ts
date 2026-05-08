import { MigrationInterface, QueryRunner } from 'typeorm';

export class RefactorChannelMappingsToRatePlanLevel1746400000000 implements MigrationInterface {
  name = 'RefactorChannelMappingsToRatePlanLevel1746400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Cannot backfill hotel-level → rate-plan-level (no 1-1 mapping). Truncate + re-seed.
    await queryRunner.query(`TRUNCATE TABLE "channel_rate_mappings"`);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN IF EXISTS "external_rate_id"`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN IF EXISTS "channel_provider"`);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "rate_plan_id" uuid`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_channel_rate_mappings_hotel_channel"`);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_channel_rate_mappings_rateplan_channel"
      ON "channel_rate_mappings"("rate_plan_id", "channel_name")
    `);

    await queryRunner.query(`
      ALTER TABLE "channel_rate_mappings"
      ADD CONSTRAINT "FK_channel_rate_mappings_rate_plan"
      FOREIGN KEY ("rate_plan_id") REFERENCES "rate_plans"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ALTER COLUMN "rate_plan_id" SET NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP CONSTRAINT IF EXISTS "FK_channel_rate_mappings_rate_plan"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_channel_rate_mappings_rateplan_channel"`);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN "rate_plan_id"`);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "external_rate_id" varchar(100)`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "channel_provider" varchar(50)`);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_channel_rate_mappings_hotel_channel"
      ON "channel_rate_mappings"("hotel_id", "channel_provider", "channel_name")
    `);
  }
}
