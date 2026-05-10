import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * RoomTypeWeeklyPricing Entity (Layer 1a)
 *
 * 1 row = 1 ISO week (Mon→Sun) per (tenant × hotel × roomType × startDate).
 * `price` = uniform week price. `overrides` = sparse DOW map keyed by ISO 1..7.
 *
 * Engine: overrides[isoDow(D)] ?? price.
 * Fallback: room_type_base_rates if no row covers D.
 */
@Entity('room_type_weekly_pricing')
@Index('idx_rt_weekly_pricing_lookup', ['tenantId', 'hotelId', 'roomTypeId', 'startDate'])
export class RoomTypeWeeklyPricing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'tenant_id' })
  tenantId: string;

  @Column({ type: 'uuid', name: 'hotel_id' })
  hotelId: string;

  @Column({ type: 'uuid', name: 'room_type_id' })
  roomTypeId: string;

  @Column({ type: 'date', name: 'start_date', comment: 'Monday of ISO week' })
  startDate: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  price: string;

  @Column({
    type: 'jsonb',
    nullable: true,
    comment: 'Sparse DOW override: { "1".."7": price }',
  })
  overrides: Record<string, number> | null;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency: string;

  @Column({ type: 'varchar', length: 16, default: 'cron' })
  source: 'cron' | 'manual';

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy: string | null;

  @Column({ type: 'uuid', name: 'updated_by', nullable: true })
  updatedBy: string | null;
}
