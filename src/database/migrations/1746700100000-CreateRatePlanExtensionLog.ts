import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRatePlanExtensionLog1746700100000 implements MigrationInterface {
  name = 'CreateRatePlanExtensionLog1746700100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plan_extension_log" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "run_id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "rate_plan_id" uuid NOT NULL,
        "rate_plan_code" varchar(200) NOT NULL,
        "source" varchar(20) NOT NULL,
        "status" varchar(50) NOT NULL,
        "template_pricing_id" uuid,
        "template_label" varchar(100),
        "template_snapshot" jsonb,
        "created_pricing_ids" uuid[] NOT NULL DEFAULT '{}',
        "extended_from" date,
        "extended_to" date,
        "rows_created" int NOT NULL DEFAULT 0,
        "performed_by" varchar(255),
        "performed_by_name" varchar(255),
        "reason" text,
        "error_message" text,
        "undone_at" TIMESTAMPTZ,
        "undone_by" varchar(255),
        "undo_expires_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL,
        "completed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rate_plan_extension_log" PRIMARY KEY ("id"),
        CONSTRAINT "FK_rate_plan_extension_log_run"
          FOREIGN KEY ("run_id") REFERENCES "rate_plan_extension_run"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_extension_log_tenant_hotel_created"
      ON "rate_plan_extension_log" ("tenant_id", "hotel_id", "created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_extension_log_rate_plan"
      ON "rate_plan_extension_log" ("rate_plan_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_extension_log_run"
      ON "rate_plan_extension_log" ("run_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_extension_log_run"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_extension_log_rate_plan"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_extension_log_tenant_hotel_created"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_extension_log"`);
  }
}
