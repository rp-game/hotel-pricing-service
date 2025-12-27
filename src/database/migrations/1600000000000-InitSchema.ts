import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CONSOLIDATED INITIAL SCHEMA MIGRATION
 *
 * This migration creates all tables from scratch, matching the complete entity structure.
 * All previous incremental migrations should be removed after this is applied.
 *
 * Database: PostgreSQL with TypeORM SnakeNamingStrategy
 * - Converts camelCase to snake_case
 * - Pluralizes table names
 */
export class InitSchema1600000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ============ RATE PLANS ============

    // Create enum types
    await queryRunner.query(`
      CREATE TYPE "rate_plan_type_enum" AS ENUM('BASE', 'DERIVED')
    `).catch(() => {}); // Ignore if exists

    await queryRunner.query(`
      CREATE TYPE "rate_plan_derivation_type_enum" AS ENUM('PERCENTAGE', 'AMOUNT')
    `).catch(() => {}); // Ignore if exists

    await queryRunner.query(`
      CREATE TYPE "rate_adjustment_type_enum" AS ENUM('PERCENTAGE', 'FIXED')
    `).catch(() => {}); // Ignore if exists

    // Create rate_plans table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plans" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "name" character varying(100) NOT NULL,
        "type" "rate_plan_type_enum" NOT NULL,
        "parent_rate_plan_id" uuid,
        "derivation_type" "rate_plan_derivation_type_enum",
        "derivation_value" numeric(10,2),
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for rate_plans
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "rate_plans_tenantid_hotelid_idx"
      ON "rate_plans"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "rate_plans_parentrateplanid_idx"
      ON "rate_plans"("parent_rate_plan_id")
    `);

    // Add foreign key for self-referencing parent_rate_plan_id
    await queryRunner.query(`
      ALTER TABLE "rate_plans"
      ADD CONSTRAINT "rate_plans_parent_rate_plan_fk"
      FOREIGN KEY ("parent_rate_plan_id")
      REFERENCES "rate_plans"("id")
      ON DELETE SET NULL
    `).catch(() => {}); // Ignore if already exists

    // ============ RATE PLAN PRICING ============

    // Create rate_plan_pricing table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rate_plan_pricing" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "rate_plan_id" uuid NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "base_price" numeric(10,2) NOT NULL,
        "monday_price" numeric(10,2),
        "tuesday_price" numeric(10,2),
        "wednesday_price" numeric(10,2),
        "thursday_price" numeric(10,2),
        "friday_price" numeric(10,2),
        "saturday_price" numeric(10,2),
        "sunday_price" numeric(10,2),
        "occupancy_rules" jsonb,
        "length_of_stay_rules" jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for rate_plan_pricing
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "base_rates_tenantid_hotelid_idx"
      ON "rate_plan_pricing"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "base_rates_roomtypeid_idx"
      ON "rate_plan_pricing"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "base_rates_startdate_enddate_idx"
      ON "rate_plan_pricing"("start_date", "end_date")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "base_rates_rate_plan_idx"
      ON "rate_plan_pricing"("rate_plan_id")
    `);

    // Add foreign key for rate_plan_id
    await queryRunner.query(`
      ALTER TABLE "rate_plan_pricing"
      ADD CONSTRAINT "rate_plan_pricing_rate_plan_fk"
      FOREIGN KEY ("rate_plan_id")
      REFERENCES "rate_plans"("id")
      ON DELETE CASCADE
    `).catch(() => {}); // Ignore if already exists

    // ============ CHANNEL RATE MAPPINGS ============

    // Create channel_rate_mappings table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "channel_rate_mappings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "rate_plan_id" uuid NOT NULL,
        "channel_provider" character varying(50) NOT NULL,
        "channel_name" character varying(100) NOT NULL,
        "external_rate_id" character varying(100),
        "is_active" boolean NOT NULL DEFAULT true,
        "pricing_config" jsonb,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create unique constraint for channel_rate_mappings
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "channel_rate_mappings_unique_idx"
      ON "channel_rate_mappings"("rate_plan_id", "channel_provider", "channel_name")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "channel_rate_mappings_provider_name_idx"
      ON "channel_rate_mappings"("channel_provider", "channel_name")
    `);

    // Add foreign key for rate_plan_id
    await queryRunner.query(`
      ALTER TABLE "channel_rate_mappings"
      ADD CONSTRAINT "channel_rate_mappings_rate_plan_fk"
      FOREIGN KEY ("rate_plan_id")
      REFERENCES "rate_plans"("id")
      ON DELETE CASCADE
    `).catch(() => {}); // Ignore if already exists

    // ============ CHANNEL RATE OVERRIDES ============

    // Create channel_rate_overrides table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "channel_rate_overrides" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "base_rate_id" uuid NOT NULL,
        "channel_provider" character varying(50) NOT NULL,
        "channel_name" character varying(100) NOT NULL,
        "override_price" numeric(10,2) NOT NULL,
        "currency" character varying(3) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create unique constraint for channel_rate_overrides
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "channel_rate_overrides_unique_idx"
      ON "channel_rate_overrides"("base_rate_id", "channel_name")
    `);

    // Add foreign key for base_rate_id
    await queryRunner.query(`
      ALTER TABLE "channel_rate_overrides"
      ADD CONSTRAINT "channel_rate_overrides_base_rate_fk"
      FOREIGN KEY ("base_rate_id")
      REFERENCES "rate_plan_pricing"("id")
      ON DELETE CASCADE
    `).catch(() => {}); // Ignore if already exists

    // ============ ROOM TYPE BASE RATES ============

    // Create room_type_base_rates table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "room_type_base_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "base_rate" numeric(10,2) NOT NULL,
        "weekday_rate" numeric(10,2),
        "weekend_rate" numeric(10,2),
        "hourly_rate" numeric(10,2),
        "use_weekday_weekend" boolean NOT NULL DEFAULT false,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for room_type_base_rates
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "room_type_base_rates_tenantid_hotelid_idx"
      ON "room_type_base_rates"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "room_type_base_rates_roomtypeid_idx"
      ON "room_type_base_rates"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "room_type_base_rates_unique_idx"
      ON "room_type_base_rates"("tenant_id", "hotel_id", "room_type_id")
    `);

    // ============ SEASONAL RATES ============

    // Create seasonal_rates table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "seasonal_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "season_name" character varying(100) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "adjustment_type" "rate_adjustment_type_enum",
        "adjustment_value" numeric(10,2) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for seasonal_rates
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "seasonal_rates_tenantid_hotelid_idx"
      ON "seasonal_rates"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "seasonal_rates_roomtypeid_idx"
      ON "seasonal_rates"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "seasonal_rates_startdate_enddate_idx"
      ON "seasonal_rates"("start_date", "end_date")
    `);

    // ============ DATE SPECIFIC RATES ============

    // Create date_specific_rates table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "date_specific_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "date" date NOT NULL,
        "rate" numeric(10,2) NOT NULL,
        "currency" character varying(10) NOT NULL,
        "notes" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for date_specific_rates
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "date_specific_rates_tenantid_hotelid_idx"
      ON "date_specific_rates"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "date_specific_rates_roomtypeid_idx"
      ON "date_specific_rates"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "date_specific_rates_date_idx"
      ON "date_specific_rates"("date")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "date_specific_rates_unique_idx"
      ON "date_specific_rates"("tenant_id", "hotel_id", "room_type_id", "date")
    `);

    // ============ CHANNEL RATES ============

    // Create channel_rates table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "channel_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "channel_name" character varying(50) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "adjustment_type" "rate_adjustment_type_enum" NOT NULL,
        "adjustment_value" numeric(10,2) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for channel_rates
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "channel_rates_tenantid_hotelid_idx"
      ON "channel_rates"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "channel_rates_roomtypeid_idx"
      ON "channel_rates"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "channel_rates_startdate_enddate_idx"
      ON "channel_rates"("start_date", "end_date")
    `);

    // ============ DYNAMIC PRICING RULES ============

    // Create dynamic_pricing_rules table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dynamic_pricing_rules" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid,
        "rule_type" character varying(50) NOT NULL,
        "rule_config" jsonb NOT NULL,
        "adjustment_type" "rate_adjustment_type_enum" NOT NULL,
        "adjustment_value" numeric(10,2) NOT NULL,
        "description" text,
        "priority" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for dynamic_pricing_rules
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "dynamic_pricing_rules_tenantid_hotelid_idx"
      ON "dynamic_pricing_rules"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "dynamic_pricing_rules_roomtypeid_idx"
      ON "dynamic_pricing_rules"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "dynamic_pricing_rules_ruletype_idx"
      ON "dynamic_pricing_rules"("rule_type")
    `);

    // ============ PROMOTIONS ============

    // Create promotions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "promotions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "name" character varying(100) NOT NULL,
        "code" character varying(50) NOT NULL,
        "description" text,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "discount_type" "rate_adjustment_type_enum" NOT NULL,
        "discount_value" numeric(10,2) NOT NULL,
        "applicable_room_types" jsonb,
        "applicable_channels" jsonb,
        "minimum_stay" integer,
        "maximum_stay" integer,
        "minimum_advance_booking_days" integer,
        "maximum_advance_booking_days" integer,
        "blackout_dates" jsonb,
        "usage_limit" integer NOT NULL DEFAULT 0,
        "usage_count" integer NOT NULL DEFAULT 0,
        "conditions" jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for promotions
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "promotions_tenantid_hotelid_idx"
      ON "promotions"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "promotions_code_idx"
      ON "promotions"("code")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "promotions_startdate_enddate_idx"
      ON "promotions"("start_date", "end_date")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "promotions_isactive_idx"
      ON "promotions"("is_active")
    `);

    // ============ OCCUPANCY DATA ============

    // Create occupancy_datas table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "occupancy_datas" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "date" date NOT NULL,
        "total_rooms" integer NOT NULL,
        "occupied_rooms" integer NOT NULL,
        "occupancy_percentage" numeric(5,2) NOT NULL,
        "booking_details" jsonb,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // ============ PRICE HISTORY ============

    // Create price_histories table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "price_histories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "date" date NOT NULL,
        "base_price" numeric(10,2) NOT NULL,
        "final_price" numeric(10,2) NOT NULL,
        "price_components" jsonb,
        "channel" character varying(50),
        "promotion_code" character varying(50),
        "event_type" character varying(50),
        "old_price" numeric(10,2),
        "new_price" numeric(10,2),
        "price_difference" numeric(10,2),
        "reason" text,
        "metadata" jsonb,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for price_histories
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "price_history_tenantid_hotelid_idx"
      ON "price_histories"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "price_history_roomtypeid_idx"
      ON "price_histories"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "price_history_date_idx"
      ON "price_histories"("date")
    `);

    // ============ EXTRA PERSON CHARGES ============

    // Create extra_person_charges table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "extra_person_charges" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "standard_occupancy" integer NOT NULL,
        "max_occupancy" integer NOT NULL,
        "extra_adult_charge" numeric(10,2) NOT NULL,
        "extra_child_charge" numeric(10,2),
        "child_max_age" integer NOT NULL DEFAULT 12,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for extra_person_charges
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "extra_person_charges_tenantid_hotelid_idx"
      ON "extra_person_charges"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "extra_person_charges_roomtypeid_idx"
      ON "extra_person_charges"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "extra_person_charges_unique_idx"
      ON "extra_person_charges"("tenant_id", "hotel_id", "room_type_id")
    `);

    // ============ MEAL PLAN RATES ============

    // Create meal_plan_rates table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "meal_plan_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "meal_plan_type" character varying(50) NOT NULL,
        "description" character varying(200),
        "additional_charge" numeric(10,2) NOT NULL,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for meal_plan_rates
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "meal_plan_rates_tenantid_hotelid_idx"
      ON "meal_plan_rates"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "meal_plan_rates_roomtypeid_idx"
      ON "meal_plan_rates"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "meal_plan_rates_unique_idx"
      ON "meal_plan_rates"("tenant_id", "hotel_id", "room_type_id", "meal_plan_type")
    `);

    // ============ LOS DISCOUNTS ============

    // Create los_discounts table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "los_discounts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid,
        "min_nights" integer NOT NULL,
        "max_nights" integer,
        "discount_type" character varying(20) NOT NULL,
        "discount_value" numeric(10,2) NOT NULL,
        "description" character varying(200),
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "valid_from" date,
        "valid_to" date,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for los_discounts
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "los_discounts_tenantid_hotelid_idx"
      ON "los_discounts"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "los_discounts_roomtypeid_idx"
      ON "los_discounts"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "los_discounts_unique_idx"
      ON "los_discounts"("tenant_id", "hotel_id", "room_type_id", "min_nights")
    `);

    // ============ HOURLY PRICING RULES ============

    // Create hourly_pricing_rules table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hourly_pricing_rules" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "room_type_id" uuid NOT NULL,
        "hourly_blocks" jsonb NOT NULL,
        "min_hours" integer NOT NULL DEFAULT 3,
        "max_hours" integer NOT NULL DEFAULT 12,
        "pricing_strategy" character varying(20) NOT NULL DEFAULT 'TIERED',
        "fallback_hourly_rate" numeric(10,2),
        "enable_dynamic_adjustments" boolean NOT NULL DEFAULT false,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "valid_from" date,
        "valid_to" date,
        "is_active" boolean NOT NULL DEFAULT true,
        "priority" integer NOT NULL DEFAULT 0,
        "description" text,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for hourly_pricing_rules
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "hourly_pricing_rules_tenantid_hotelid_idx"
      ON "hourly_pricing_rules"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "hourly_pricing_rules_roomtypeid_idx"
      ON "hourly_pricing_rules"("room_type_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "hourly_pricing_rules_isactive_idx"
      ON "hourly_pricing_rules"("is_active")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "hourly_pricing_rules_unique_idx"
      ON "hourly_pricing_rules"("tenant_id", "hotel_id", "room_type_id")
    `);

    // ============ HOURLY PEAK PERIODS ============

    // Create hourly_peak_periods table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hourly_peak_periods" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "hotel_id" uuid NOT NULL,
        "hourly_pricing_rule_id" uuid NOT NULL,
        "period_name" character varying(50) NOT NULL,
        "start_time" character varying(5) NOT NULL,
        "end_time" character varying(5) NOT NULL,
        "days_of_week" jsonb NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
        "adjustment_type" character varying(20) NOT NULL DEFAULT 'PERCENTAGE',
        "multiplier" numeric(5,2) NOT NULL,
        "fixed_adjustment" numeric(10,2),
        "is_active" boolean NOT NULL DEFAULT true,
        "priority" integer NOT NULL DEFAULT 0,
        "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for hourly_peak_periods
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "hourly_peak_periods_tenantid_hotelid_idx"
      ON "hourly_peak_periods"("tenant_id", "hotel_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "hourly_peak_periods_hourlypriciingrulesid_idx"
      ON "hourly_peak_periods"("hourly_pricing_rule_id")
    `);

    // Add foreign key for hourly_pricing_rule_id
    await queryRunner.query(`
      ALTER TABLE "hourly_peak_periods"
      ADD CONSTRAINT "hourly_peak_periods_hourly_pricing_rule_fk"
      FOREIGN KEY ("hourly_pricing_rule_id")
      REFERENCES "hourly_pricing_rules"("id")
      ON DELETE CASCADE
    `).catch(() => {}); // Ignore if already exists
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order of creation (respecting foreign key dependencies)
    await queryRunner.query(`DROP TABLE IF EXISTS "hourly_peak_periods" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "hourly_pricing_rules" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "los_discounts" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "meal_plan_rates" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "extra_person_charges" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "price_histories" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "occupancy_datas" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "promotions" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dynamic_pricing_rules" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "channel_rates" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "date_specific_rates" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "seasonal_rates" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "room_type_base_rates" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "channel_rate_overrides" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "channel_rate_mappings" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plan_pricing" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rate_plans" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "rate_plan_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "rate_plan_derivation_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "rate_adjustment_type_enum"`);
  }
}
