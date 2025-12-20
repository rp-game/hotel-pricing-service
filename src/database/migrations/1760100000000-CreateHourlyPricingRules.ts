import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateHourlyPricingRules1760100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create hourly_pricing_rules table
    await queryRunner.query(`
      CREATE TABLE "hourly_pricing_rules" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "hotelId" uuid NOT NULL,
        "roomTypeId" uuid NOT NULL,
        "hourlyBlocks" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "minHours" integer NOT NULL DEFAULT 3,
        "maxHours" integer NOT NULL DEFAULT 12,
        "pricingStrategy" varchar(20) NOT NULL DEFAULT 'TIERED',
        "fallbackHourlyRate" numeric(10,2),
        "enableDynamicAdjustments" boolean NOT NULL DEFAULT false,
        "currency" varchar(3) NOT NULL DEFAULT 'VND',
        "validFrom" date,
        "validTo" date,
        "isActive" boolean NOT NULL DEFAULT true,
        "priority" integer NOT NULL DEFAULT 0,
        "description" text,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "UQ_hourly_pricing_tenant_hotel_room" UNIQUE ("tenantId", "hotelId", "roomTypeId")
      );
    `);

    // Create indexes for hourly_pricing_rules
    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_pricing_tenant_hotel" ON "hourly_pricing_rules" ("tenantId", "hotelId");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_pricing_room_type" ON "hourly_pricing_rules" ("roomTypeId");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_pricing_active" ON "hourly_pricing_rules" ("isActive");
    `);

    // Create hourly_peak_periods table
    await queryRunner.query(`
      CREATE TABLE "hourly_peak_periods" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "hotelId" uuid NOT NULL,
        "hourlyPricingRuleId" uuid NOT NULL,
        "periodName" varchar(50) NOT NULL,
        "startTime" varchar(5) NOT NULL,
        "endTime" varchar(5) NOT NULL,
        "daysOfWeek" jsonb NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
        "adjustmentType" varchar(20) NOT NULL DEFAULT 'PERCENTAGE',
        "multiplier" numeric(5,2) NOT NULL,
        "fixedAdjustment" numeric(10,2),
        "isActive" boolean NOT NULL DEFAULT true,
        "priority" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_hourly_peak_rule" FOREIGN KEY ("hourlyPricingRuleId")
          REFERENCES "hourly_pricing_rules"("id") ON DELETE CASCADE
      );
    `);

    // Create indexes for hourly_peak_periods
    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_peak_tenant_hotel" ON "hourly_peak_periods" ("tenantId", "hotelId");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_peak_rule" ON "hourly_peak_periods" ("hourlyPricingRuleId");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_peak_active" ON "hourly_peak_periods" ("isActive");
    `);

    // GIN index for daysOfWeek JSONB
    await queryRunner.query(`
      CREATE INDEX "IDX_hourly_peak_days" ON "hourly_peak_periods" USING gin("daysOfWeek");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_peak_days"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_peak_active"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_peak_rule"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_peak_tenant_hotel"`);

    // Drop tables
    await queryRunner.query(`DROP TABLE IF EXISTS "hourly_peak_periods"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_pricing_active"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_pricing_room_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hourly_pricing_tenant_hotel"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "hourly_pricing_rules"`);
  }
}
