import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPerCustomerLimitAndFlashSale1742700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS max_usage_per_customer INTEGER`);
    await queryRunner.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS flash_sale_start_time VARCHAR(5)`);
    await queryRunner.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS flash_sale_end_time VARCHAR(5)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE promotions DROP COLUMN IF EXISTS flash_sale_end_time`);
    await queryRunner.query(`ALTER TABLE promotions DROP COLUMN IF EXISTS flash_sale_start_time`);
    await queryRunner.query(`ALTER TABLE promotions DROP COLUMN IF EXISTS max_usage_per_customer`);
  }
}
