import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPerCustomerLimitAndFlashSale1742700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions ADD COLUMN IF NOT EXISTS max_usage_per_customer INTEGER;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions ADD COLUMN IF NOT EXISTS flash_sale_start_time VARCHAR(5);
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions ADD COLUMN IF NOT EXISTS flash_sale_end_time VARCHAR(5);
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions DROP COLUMN IF EXISTS flash_sale_end_time;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions DROP COLUMN IF EXISTS flash_sale_start_time;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE promotions DROP COLUMN IF EXISTS max_usage_per_customer;
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$
    `);
  }
}
