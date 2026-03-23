import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAccountFieldsToRatePlans1743000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE rate_plans ADD COLUMN IF NOT EXISTS account_id UUID NULL;
      ALTER TABLE rate_plans ADD COLUMN IF NOT EXISTS account_type VARCHAR(50) NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_rate_plans_account_id ON rate_plans(account_id);
      CREATE INDEX IF NOT EXISTS idx_rate_plans_account_type ON rate_plans(account_type);
    `);

    // Migrate existing corporate plans to new fields (column may not exist on fresh DB)
    await queryRunner.query(`
      DO $$ BEGIN
        UPDATE rate_plans
        SET account_id = corporate_account_id, account_type = 'CORPORATE'
        WHERE corporate_account_id IS NOT NULL AND account_id IS NULL;
      EXCEPTION WHEN undefined_column THEN NULL;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_rate_plans_account_type;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_rate_plans_account_id;`);
    await queryRunner.query(`ALTER TABLE rate_plans DROP COLUMN IF EXISTS account_type;`);
    await queryRunner.query(`ALTER TABLE rate_plans DROP COLUMN IF EXISTS account_id;`);
  }
}
