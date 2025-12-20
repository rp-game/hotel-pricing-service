import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
  OneToMany,
} from 'typeorm';
import { HourlyPeakPeriod } from './hourly-peak-period.entity';

// TypeScript interface for JSONB field
export interface HourlyBlock {
  blockName: string; // e.g., "First 3 hours"
  fromHour: number; // 1-based: 1 = first hour
  toHour: number; // Inclusive: 3 = up to 3rd hour
  ratePerHour: number; // Rate per hour in this block
  isFlat?: boolean; // If true, charge flat rate for entire block
  flatAmount?: number; // Flat amount if isFlat = true
}

@Entity('hourly_pricing_rules')
@Index(['tenantId', 'hotelId'])
@Index(['roomTypeId'])
@Index(['isActive'])
@Unique(['tenantId', 'hotelId', 'roomTypeId'])
export class HourlyPricingRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid')
  roomTypeId: string;

  // Tiered block pricing stored as JSONB for flexibility
  @Column({
    type: 'jsonb',
    comment: 'Tiered hour blocks with rates (e.g., Hours 1-3 at 100k, 4-6 at 80k)',
    default: [],
  })
  hourlyBlocks: HourlyBlock[];

  // Minimum hours to enforce
  @Column({
    type: 'int',
    default: 3,
    comment: 'Minimum hours required for hourly booking',
  })
  minHours: number;

  // Maximum hours before switching to overnight
  @Column({
    type: 'int',
    default: 12,
    comment: 'Maximum hours allowed before switching to overnight rate',
  })
  maxHours: number;

  // Pricing strategy determines calculation approach
  @Column({
    type: 'varchar',
    length: 20,
    default: 'TIERED',
    comment: 'TIERED = use hourlyBlocks, FLAT = fixed hourly rate, HYBRID = blocks then flat',
  })
  pricingStrategy: 'TIERED' | 'FLAT' | 'HYBRID';

  // Fallback hourly rate (used if no blocks match or strategy is FLAT)
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Fallback hourly rate if no blocks defined or strategy is FLAT',
  })
  fallbackHourlyRate?: number;

  // Whether to apply dynamic adjustments (occupancy, seasonal, etc.)
  @Column({
    type: 'boolean',
    default: false,
    comment: 'Enable occupancy, seasonal, and promotional adjustments for hourly bookings',
  })
  enableDynamicAdjustments: boolean;

  // Currency code
  @Column({
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency: string;

  // Effective date range
  @Column({
    type: 'date',
    nullable: true,
    comment: 'Start date (null = always active)',
  })
  validFrom?: Date;

  @Column({
    type: 'date',
    nullable: true,
    comment: 'End date (null = no expiry)',
  })
  validTo?: Date;

  // Active/inactive flag
  @Column({ default: true })
  isActive: boolean;

  // Priority for multiple rules (higher = applied first)
  @Column({
    type: 'int',
    default: 0,
    comment: 'Priority for overlapping rules (higher value = higher priority)',
  })
  priority: number;

  // Human-readable description
  @Column({
    type: 'text',
    nullable: true,
  })
  description?: string;

  // Timestamps
  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => HourlyPeakPeriod, (period) => period.hourlyPricingRule, {
    cascade: true,
    onDelete: 'CASCADE',
  })
  peakPeriods: HourlyPeakPeriod[];
}
