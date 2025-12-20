import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';

/**
 * RoomTypeBaseRate Entity
 *
 * Represents simple base pricing for each room type.
 * This is the foundation layer - one base rate per room type.
 *
 * Purpose:
 * - Store simple base rate for each room type
 * - Used in "Room Rates" menu for basic pricing management
 * - Foundation for rate plan calculations
 *
 * Architecture Layer: Foundation (Layer 1)
 * - Room Type → Base Rate (simple number)
 *   └─ Rate Plans (derive from this)
 *       └─ Channel Distribution (+ markup)
 *
 * Example:
 * - Room Type "Deluxe" → base_rate = 1,200,000 VND
 * - Room Type "Suite" → base_rate = 2,000,000 VND
 *
 * See: /documents/PRICING-REFACTOR-PLAN.md
 */
@Entity('room_type_base_rates')
@Index(['tenantId', 'hotelId'])
@Index(['roomTypeId'])
@Unique(['tenantId', 'hotelId', 'roomTypeId'])
export class RoomTypeBaseRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid', {
    comment: 'Reference to room type in inventory service',
  })
  roomTypeId: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    comment: 'Simple base rate for this room type',
  })
  baseRate: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Rate for weekdays (Monday-Thursday)',
  })
  weekdayRate?: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Rate for weekends (Friday-Sunday)',
  })
  weekendRate?: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Hourly rate for hourly bookings (if not set, will default to baseRate / 24)',
  })
  hourlyRate?: number;

  @Column({
    type: 'boolean',
    default: false,
    comment: 'Enable weekday/weekend pricing instead of base rate',
  })
  useWeekdayWeekend: boolean;

  @Column({
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
