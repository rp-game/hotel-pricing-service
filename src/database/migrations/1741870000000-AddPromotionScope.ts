import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Add multi-tenant promotion scope
 *
 * Changes:
 * 1. Add `promotion_scope` enum column (HOTEL | CHAIN), default HOTEL
 * 2. Rename `hotel_id` column to use explicit name (ensures TypeORM picks up nullable correctly)
 * 3. Make `hotel_id` nullable (CHAIN scope promotions have NULL hotelId)
 * 4. Drop old global unique index on `code`
 * 5. Add two partial unique indexes:
 *    - HOTEL scope: unique(tenant_id, hotel_id, code) WHERE hotel_id IS NOT NULL
 *    - CHAIN scope: unique(tenant_id, code) WHERE hotel_id IS NULL
 * 6. Backfill existing promotions: promotionScope = 'HOTEL'
 */
export class AddPromotionScope1741870000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create enum type
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE promotion_scope_enum AS ENUM ('HOTEL', 'CHAIN');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // 2. Add promotion_scope column, default HOTEL
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "promotions"
        ADD COLUMN IF NOT EXISTS "promotion_scope" promotion_scope_enum NOT NULL DEFAULT 'HOTEL';
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    // 3. Make hotel_id nullable
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "promotions"
        ALTER COLUMN "hotel_id" DROP NOT NULL;
      EXCEPTION WHEN undefined_table THEN NULL;
                WHEN undefined_column THEN NULL;
      END $$
    `);

    // 4. Drop the old global unique index on code
    await queryRunner.query(`
      DROP INDEX IF EXISTS "promotions_code_idx";
    `);
    // Also drop the inline unique constraint if it exists as a separate constraint
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "promotions" DROP CONSTRAINT IF EXISTS "UQ_promotions_code";
      EXCEPTION WHEN undefined_table THEN NULL;
                WHEN others THEN null;
      END $$;
    `);

    // 5. Add partial unique indexes (per-tenant scope)
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE UNIQUE INDEX IF NOT EXISTS "promotions_code_hotel_unique"
        ON "promotions" ("tenant_id", "hotel_id", "code")
        WHERE "hotel_id" IS NOT NULL;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE UNIQUE INDEX IF NOT EXISTS "promotions_code_chain_unique"
        ON "promotions" ("tenant_id", "code")
        WHERE "hotel_id" IS NULL;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    // 6. Add scope index for filtering
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE INDEX IF NOT EXISTS "promotions_scope_idx"
        ON "promotions" ("promotion_scope");
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    // 7. Backfill: all existing promotions are HOTEL scope
    await queryRunner.query(`
      DO $$ BEGIN
        UPDATE "promotions" SET "promotion_scope" = 'HOTEL' WHERE "promotion_scope" IS NULL;
      EXCEPTION WHEN undefined_table THEN NULL;
                WHEN undefined_column THEN NULL;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "promotions_scope_idx";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "promotions_code_chain_unique";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "promotions_code_hotel_unique";`);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE UNIQUE INDEX "promotions_code_idx" ON "promotions" ("code");
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "promotions" ALTER COLUMN "hotel_id" SET NOT NULL;
      EXCEPTION WHEN undefined_table THEN NULL;
                WHEN undefined_column THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "promotions" DROP COLUMN IF EXISTS "promotion_scope";
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);

    await queryRunner.query(`DROP TYPE IF EXISTS promotion_scope_enum;`);
  }
}
