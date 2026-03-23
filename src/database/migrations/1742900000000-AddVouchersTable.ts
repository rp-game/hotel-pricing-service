import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVouchersTable1742900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS vouchers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        hotel_id UUID,
        code VARCHAR(50) NOT NULL,
        batch_id UUID,
        type VARCHAR(20) NOT NULL,
        value DECIMAL(10,2) NOT NULL,
        min_booking_amount DECIMAL(10,2),
        applicable_room_types JSONB,
        valid_from DATE NOT NULL,
        valid_to DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        issued_to_customer_id UUID,
        used_by_customer_id UUID,
        used_in_booking_id UUID,
        used_at TIMESTAMPTZ,
        source VARCHAR(50),
        notes TEXT,
        created_by UUID NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_voucher_tenant_code ON vouchers(tenant_id, code)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_voucher_tenant_status ON vouchers(tenant_id, status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_voucher_batch ON vouchers(batch_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_voucher_issued_to ON vouchers(issued_to_customer_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS vouchers`);
  }
}
