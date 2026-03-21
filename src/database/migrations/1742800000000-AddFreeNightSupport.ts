import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFreeNightSupport1742800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Convert ONLY promotions.discount_type from enum to varchar (T1: do NOT drop enum — other tables use it)
    await queryRunner.query(`ALTER TABLE promotions ALTER COLUMN discount_type TYPE varchar(20) USING discount_type::text`);
    await queryRunner.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS free_night_stay_required INTEGER`);
    await queryRunner.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS free_night_count INTEGER DEFAULT 1`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE promotions DROP COLUMN IF EXISTS free_night_count`);
    await queryRunner.query(`ALTER TABLE promotions DROP COLUMN IF EXISTS free_night_stay_required`);
    // Revert varchar to enum (only safe if no FREE_NIGHT values exist)
    await queryRunner.query(`ALTER TABLE promotions ALTER COLUMN discount_type TYPE rate_adjustment_type USING discount_type::rate_adjustment_type`);
  }
}
