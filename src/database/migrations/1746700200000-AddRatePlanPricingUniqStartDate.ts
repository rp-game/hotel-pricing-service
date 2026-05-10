import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Unique (rate_plan_id, room_type_id, start_date) trên rate_plan_pricing.
 * Pre-check duplicate rows; nếu có → fail-loud (manual cleanup trước rerun).
 */
export class AddRatePlanPricingUniqStartDate1746700200000 implements MigrationInterface {
  name = 'AddRatePlanPricingUniqStartDate1746700200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const dups: Array<{ rate_plan_id: string; room_type_id: string; start_date: string; cnt: string }> =
      await queryRunner.query(`
        SELECT rate_plan_id, room_type_id, start_date, COUNT(*) AS cnt
        FROM rate_plan_pricing
        GROUP BY rate_plan_id, room_type_id, start_date
        HAVING COUNT(*) > 1
        LIMIT 5
      `);
    if (dups.length > 0) {
      throw new Error(
        `[migration] rate_plan_pricing has duplicate (rate_plan_id, room_type_id, start_date). ` +
          `Sample: ${JSON.stringify(dups)}. Cleanup manually before re-running migration.`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_rate_plan_pricing_plan_room_start"
      ON "rate_plan_pricing" ("rate_plan_id", "room_type_id", "start_date")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_rate_plan_pricing_plan_room_start"`);
  }
}
