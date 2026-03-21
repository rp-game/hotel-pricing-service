import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, Unique } from 'typeorm';

@Entity('vouchers')
@Unique('uq_voucher_tenant_code', ['tenantId', 'code'])
@Index('idx_voucher_tenant_status', ['tenantId', 'status'])
@Index('idx_voucher_batch', ['batchId'])
@Index('idx_voucher_issued_to', ['issuedToCustomerId'])
export class Voucher {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'tenant_id' })
  tenantId: string;

  @Column({ type: 'uuid', name: 'hotel_id', nullable: true })
  hotelId: string | null;

  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'uuid', name: 'batch_id', nullable: true })
  batchId: string | null;

  @Column({ type: 'varchar', length: 20 })
  type: string; // VALUE | DISCOUNT_PERCENT | DISCOUNT_FIXED

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  value: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, name: 'min_booking_amount' })
  minBookingAmount: number | null;

  @Column({ type: 'jsonb', nullable: true, name: 'applicable_room_types' })
  applicableRoomTypes: string[] | null;

  @Column({ type: 'date', name: 'valid_from' })
  validFrom: Date;

  @Column({ type: 'date', name: 'valid_to' })
  validTo: Date;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status: string; // ACTIVE | USED | EXPIRED | CANCELLED

  @Column({ type: 'uuid', nullable: true, name: 'issued_to_customer_id' })
  issuedToCustomerId: string | null;

  @Column({ type: 'uuid', nullable: true, name: 'used_by_customer_id' })
  usedByCustomerId: string | null;

  @Column({ type: 'uuid', nullable: true, name: 'used_in_booking_id' })
  usedInBookingId: string | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'used_at' })
  usedAt: Date | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  source: string | null; // SHOPEE, LAZADA, GOTIT, MANUAL, LOYALTY

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'uuid', name: 'created_by' })
  createdBy: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
