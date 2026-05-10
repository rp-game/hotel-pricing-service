import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Create room_type_weekly_pricing table (Layer 1a).
 *
 * Each row = 1 ISO week (Mon→Sun) per (tenant × hotel × roomType × startDate).
 * `price` = uniform week price. `overrides` JSONB = sparse DOW map { "1".."7": price }.
 * Engine resolve: overrides[isoDow(D)] ?? price; fallback to room_type_base_rates if no row.
 */
export class CreateRoomTypeWeeklyPricing1746900000000 implements MigrationInterface {
  name = 'CreateRoomTypeWeeklyPricing1746900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "room_type_weekly_pricing" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "start_date" date NOT NULL,
        "price" numeric(18,2) NOT NULL,
        "overrides" jsonb,
        "currency" varchar(3) NOT NULL DEFAULT 'VND',
        "source" varchar(16) NOT NULL DEFAULT 'cron',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "pk_room_type_weekly_pricing" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_rt_weekly_pricing_room_week"
      ON "room_type_weekly_pricing" ("tenant_id", "hotel_id", "room_type_id", "start_date")
      WHERE "is_active" = true
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rt_weekly_pricing_lookup"
      ON "room_type_weekly_pricing" ("tenant_id", "hotel_id", "room_type_id", "start_date")
      WHERE "is_active" = true
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rt_weekly_pricing_source"
      ON "room_type_weekly_pricing" ("source") WHERE "is_active" = true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rt_weekly_pricing_source"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rt_weekly_pricing_lookup"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_rt_weekly_pricing_room_week"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "room_type_weekly_pricing"`);
  }
}
