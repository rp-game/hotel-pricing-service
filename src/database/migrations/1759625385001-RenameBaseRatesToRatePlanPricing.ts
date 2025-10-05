import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameBaseRatesToRatePlanPricing1736000001000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Rename table to clarify its purpose
    await queryRunner.renameTable('base_rates', 'rate_plan_pricing');
    
    // Make rate_plan_id NOT NULL (it must belong to a rate plan)
    // First, delete any records where rate_plan_id is null
    await queryRunner.query(
      `DELETE FROM rate_plan_pricing WHERE rate_plan_id IS NULL`,
    );
    
    // Then set NOT NULL constraint
    await queryRunner.query(
      `ALTER TABLE rate_plan_pricing ALTER COLUMN rate_plan_id SET NOT NULL`,
    );
    
    // Update FK constraint name
    await queryRunner.query(
      `ALTER TABLE rate_plan_pricing 
       RENAME CONSTRAINT "FK_56ee9e7eb69406bae3b36854d4b" 
       TO "FK_rate_plan_pricing_rate_plan"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reverse FK constraint name
    await queryRunner.query(
      `ALTER TABLE rate_plan_pricing 
       RENAME CONSTRAINT "FK_rate_plan_pricing_rate_plan" 
       TO "FK_56ee9e7eb69406bae3b36854d4b"`,
    );
    
    // Make rate_plan_id nullable again
    await queryRunner.query(
      `ALTER TABLE rate_plan_pricing ALTER COLUMN rate_plan_id DROP NOT NULL`,
    );
    
    // Rename table back
    await queryRunner.renameTable('rate_plan_pricing', 'base_rates');
  }
}
