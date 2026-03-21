import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, Unique } from 'typeorm';

@Entity('promotion_usage')
@Index('idx_promotion_usage_promotion_id', ['promotionId'])
@Index('idx_promotion_usage_customer', ['promotionId', 'customerId'])
@Index('idx_promotion_usage_booking', ['bookingId'])
@Unique('uq_promotion_usage_promotion_booking', ['promotionId', 'bookingId'])
export class PromotionUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'tenant_id' })
  tenantId: string;

  @Column({ type: 'uuid', name: 'promotion_id' })
  promotionId: string;

  @Column({ type: 'uuid', name: 'booking_id' })
  bookingId: string;

  @Column({ type: 'uuid', name: 'customer_id', nullable: true })
  customerId: string | null;

  @Column({ type: 'uuid', name: 'hotel_id' })
  hotelId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'discount_amount' })
  discountAmount: number;

  @Column({ type: 'varchar', length: 20, name: 'discount_type' })
  discountType: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'original_amount' })
  originalAmount: number;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status: string; // ACTIVE | REVERSED

  @Column({ type: 'timestamptz', name: 'used_at', default: () => 'NOW()' })
  usedAt: Date;

  @Column({ type: 'timestamptz', name: 'reversed_at', nullable: true })
  reversedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
