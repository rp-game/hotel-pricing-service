import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRatePlanExtensionRun1746700000000 implements MigrationInterface {
  name = 'CreateRatePlanExtensionRun1746700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plan_extension_run" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "source" varchar(20) NOT NULL,
        "status" varchar(20) NOT NULL,
        "total_plans" int NOT NULL DEFAULT 0,
        "success_count" int NOT NULL DEFAULT 0,
        "skipped_count" int NOT NULL DEFAULT 0,
        "failed_count" int NOT NULL DEFAULT 0,
        "trigger_note" text,
        "started_at" TIMESTAMPTZ NOT NULL,
        "completed_at" TIMESTAMPTZ,
        "error_message" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rate_plan_extension_run" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_extension_run_started"
      ON "rate_plan_extension_run" ("started_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_extension_run_started"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_extension_run"`);
  }
}
