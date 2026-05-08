import { MigrationInterface, QueryRunner } from 'typeorm';

export class RefactorChannelRateMappings1746300000000 implements MigrationInterface {
  name = 'RefactorChannelRateMappings1746300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "hotel_id" uuid`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "tenant_id" uuid`);

    // Backfill hotel_id and tenant_id from rate_plans
    await queryRunner.query(`
      UPDATE "channel_rate_mappings" crm
      SET "hotel_id" = rp."hotel_id",
          "tenant_id" = rp."tenant_id"
      FROM "rate_plans" rp
      WHERE rp."id" = crm."rate_plan_id"
    `);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ALTER COLUMN "hotel_id" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ALTER COLUMN "tenant_id" SET NOT NULL`);

    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP CONSTRAINT IF EXISTS "FK_channel_rate_mappings_rate_plan"`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN "rate_plan_id"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_channel_rate_mappings_ratePlanId_channelProvider_channelName"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_channel_rate_mappings_hotel_channel"
      ON "channel_rate_mappings"("hotel_id", "channel_provider", "channel_name")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_channel_rate_mappings_hotel_channel"`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" ADD COLUMN "rate_plan_id" uuid`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN "hotel_id"`);
    await queryRunner.query(`ALTER TABLE "channel_rate_mappings" DROP COLUMN "tenant_id"`);
    await queryRunner.query(`
      CREATE INDEX "IDX_channel_rate_mappings_ratePlanId_channelProvider_channelName"
      ON "channel_rate_mappings"("rate_plan_id", "channel_provider", "channel_name")
    `);
  }
}
