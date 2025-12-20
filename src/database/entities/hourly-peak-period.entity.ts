import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { HourlyPricingRule } from './hourly-pricing-rule.entity';

@Entity('hourly_peak_periods')
@Index(['tenantId', 'hotelId'])
@Index(['hourlyPricingRuleId'])
@Index(['daysOfWeek'], { where: 'is_active = true' })
export class HourlyPeakPeriod {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid')
  hourlyPricingRuleId: string;

  // Peak period name
  @Column({
    type: 'varchar',
    length: 50,
    comment: 'Peak period name (e.g., Morning Rush, Night Discount)',
  })
  periodName: string;

  // Time range (HH:00 format only)
  @Column({
    type: 'varchar',
    length: 5,
    comment: 'Start time in HH:00 format (e.g., 06:00)',
  })
  startTime: string;

  @Column({
    type: 'varchar',
    length: 5,
    comment: 'End time in HH:00 format (e.g., 21:00)',
  })
  endTime: string;

  // Day of week applicability (JSONB array)
  @Column({
    type: 'jsonb',
    default: [0, 1, 2, 3, 4, 5, 6],
    comment: 'Days of week: [0=Sunday, 1=Monday, ..., 6=Saturday]',
  })
  daysOfWeek: number[];

  // Adjustment type and value
  @Column({
    type: 'varchar',
    length: 20,
    default: 'PERCENTAGE',
    enum: ['PERCENTAGE', 'FIXED'],
  })
  adjustmentType: 'PERCENTAGE' | 'FIXED';

  // Multiplier for percentage adjustments (1.2 = 20% increase, 0.8 = 20% decrease)
  @Column({
    type: 'decimal',
    precision: 5,
    scale: 2,
    comment: 'Multiplier for PERCENTAGE type (1.2 = 20% increase, 0.8 = 20% decrease)',
  })
  multiplier: number;

  // Fixed adjustment amount (for FIXED type)
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Fixed adjustment amount (only used if adjustmentType = FIXED)',
  })
  fixedAdjustment?: number;

  // Active/inactive flag
  @Column({ default: true })
  isActive: boolean;

  // Priority for overlapping periods (higher = applied first)
  @Column({
    type: 'int',
    default: 0,
    comment: 'Priority for overlapping periods (higher value = higher priority)',
  })
  priority: number;

  // Timestamps
  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @ManyToOne(() => HourlyPricingRule, (rule) => rule.peakPeriods, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'hourlyPricingRuleId' })
  hourlyPricingRule: HourlyPricingRule;
}
