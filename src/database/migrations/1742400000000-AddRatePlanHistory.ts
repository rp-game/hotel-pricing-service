import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRatePlanHistory1742400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plan_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "rate_plan_id" uuid NOT NULL,
        "rate_plan_name" varchar(200) NOT NULL,
        "action" varchar(30) NOT NULL,
        "previous_data" jsonb,
        "new_data" jsonb,
        "performed_by" uuid NOT NULL,
        "performed_by_name" varchar(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rate_plan_history" PRIMARY KEY ("id")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_history_tenant_hotel_created"
      ON "rate_plan_history" ("tenant_id", "hotel_id", "created_at");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_history_rate_plan_id"
      ON "rate_plan_history" ("rate_plan_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_history_rate_plan_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_history_tenant_hotel_created";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_history";`);
  }
}
