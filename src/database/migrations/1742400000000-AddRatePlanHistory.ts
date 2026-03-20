import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRatePlanHistory1742400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plan_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" uuid NOT NULL,
        "hotelId" uuid NOT NULL,
        "ratePlanId" uuid NOT NULL,
        "ratePlanName" varchar(200) NOT NULL,
        "action" varchar(30) NOT NULL,
        "previousData" jsonb,
        "newData" jsonb,
        "performedBy" uuid NOT NULL,
        "performedByName" varchar(255) NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rate_plan_history" PRIMARY KEY ("id")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_history_tenant_hotel_created"
      ON "rate_plan_history" ("tenantId", "hotelId", "createdAt");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_rate_plan_history_rate_plan_id"
      ON "rate_plan_history" ("ratePlanId");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_history_rate_plan_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plan_history_tenant_hotel_created";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_history";`);
  }
}
