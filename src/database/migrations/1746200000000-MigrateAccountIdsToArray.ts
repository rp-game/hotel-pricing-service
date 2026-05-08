import { MigrationInterface, QueryRunner } from 'typeorm';

export class MigrateAccountIdsToArray1746200000000 implements MigrationInterface {
  name = 'MigrateAccountIdsToArray1746200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "rate_plans" ADD COLUMN "account_ids" text[]`);
    await queryRunner.query(`ALTER TABLE "rate_plans" ADD COLUMN "account_names" text[]`);

    // Migrate existing data
    await queryRunner.query(`
      UPDATE "rate_plans"
      SET "account_ids" = ARRAY[COALESCE("corporate_account_id"::text, "account_id"::text)]
      WHERE "corporate_account_id" IS NOT NULL OR "account_id" IS NOT NULL
    `);
    await queryRunner.query(`
      UPDATE "rate_plans"
      SET "account_names" = ARRAY["corporate_account_name"]
      WHERE "corporate_account_name" IS NOT NULL
    `);

    await queryRunner.query(`ALTER TABLE "rate_plans" DROP COLUMN "corporate_account_id"`);
    await queryRunner.query(`ALTER TABLE "rate_plans" DROP COLUMN "corporate_account_name"`);
    await queryRunner.query(`ALTER TABLE "rate_plans" DROP COLUMN "account_id"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plans_corporate_account"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plans_account_id"`);
    await queryRunner.query(`CREATE INDEX "idx_rate_plans_account_ids" ON "rate_plans" USING GIN("account_ids")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rate_plans_account_ids"`);
    await queryRunner.query(`ALTER TABLE "rate_plans" ADD COLUMN "corporate_account_id" uuid`);
    await queryRunner.query(`ALTER TABLE "rate_plans" ADD COLUMN "corporate_account_name" varchar(200)`);
    await queryRunner.query(`ALTER TABLE "rate_plans" ADD COLUMN "account_id" uuid`);
    await queryRunner.query(`
      UPDATE "rate_plans"
      SET "account_id" = "account_ids"[1]::uuid
      WHERE "account_ids" IS NOT NULL
    `);
    await queryRunner.query(`
      UPDATE "rate_plans"
      SET "corporate_account_name" = "account_names"[1]
      WHERE "account_names" IS NOT NULL
    `);
    await queryRunner.query(`ALTER TABLE "rate_plans" DROP COLUMN "account_ids"`);
    await queryRunner.query(`ALTER TABLE "rate_plans" DROP COLUMN "account_names"`);
    await queryRunner.query(`CREATE INDEX "idx_rate_plans_corporate_account" ON "rate_plans"("corporate_account_id")`);
    await queryRunner.query(`CREATE INDEX "idx_rate_plans_account_id" ON "rate_plans"("account_id")`);
  }
}
