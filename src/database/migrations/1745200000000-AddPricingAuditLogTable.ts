import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPricingAuditLogTable1745200000000 implements MigrationInterface {
  name = 'AddPricingAuditLogTable1745200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "pricing_audit_log" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "resource_type" character varying(50) NOT NULL,
        "resource_id" uuid,
        "resource_name" character varying(200),
        "action" character varying(30) NOT NULL,
        "previous_data" jsonb,
        "new_data" jsonb,
        "performed_by" character varying(255),
        "performed_by_name" character varying(255),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pricing_audit_log" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_pricing_audit_log_tenant_hotel_created"
      ON "pricing_audit_log" ("tenant_id", "hotel_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_pricing_audit_log_resource"
      ON "pricing_audit_log" ("resource_type", "resource_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_pricing_audit_log_resource"`);
    await queryRunner.query(`DROP INDEX "idx_pricing_audit_log_tenant_hotel_created"`);
    await queryRunner.query(`DROP TABLE "pricing_audit_log"`);
  }
}
