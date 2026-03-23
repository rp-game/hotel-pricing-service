import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPromotionUsageTable1742600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS promotion_usage (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        promotion_id UUID NOT NULL,
        booking_id UUID NOT NULL,
        customer_id UUID,
        hotel_id UUID NOT NULL,
        discount_amount DECIMAL(10,2) NOT NULL,
        discount_type VARCHAR(20) NOT NULL,
        original_amount DECIMAL(10,2) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        reversed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_promotion_id ON promotion_usage(promotion_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_customer ON promotion_usage(promotion_id, customer_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_booking ON promotion_usage(booking_id)`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_promotion_usage_promotion_booking ON promotion_usage(promotion_id, booking_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS promotion_usage`);
  }
}
