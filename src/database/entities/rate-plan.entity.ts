import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ChannelRateMapping } from './channel-rate-mapping.entity';

/**
 * RatePlan Entity
 *
 * Represents a rate plan that defines pricing strategy for a hotel.
 * Supports both BASE rate plans (foundation rates) and DERIVED rate plans
 * (calculated from base rates using percentage or amount adjustments).
 *
 * Industry Standard Concept:
 * - Used by ALL major channel managers (STAAH, Siteminder, Cloudbeds, RMS, Beds24)
 * - Base Rate = Foundation rate (e.g., "Best Available Rate")
 * - Derived Rate = Auto-calculated from base (e.g., "BAR + 4%" for Booking.com)
 *
 * Examples:
 * 1. Base Rate Plan:
 *    - name: "Best Available Rate"
 *    - type: BASE
 *    - Used as default for all channels
 *
 * 2. Derived Rate Plan (Percentage):
 *    - name: "BAR + 4%"
 *    - type: DERIVED
 *    - parentRatePlanId: [BAR ID]
 *    - derivationType: PERCENTAGE
 *    - derivationValue: 4
 *    - If base rate is $250, derived rate = $250 * 1.04 = $260
 *
 * 3. Derived Rate Plan (Amount):
 *    - name: "BAR + $10"
 *    - type: DERIVED
 *    - parentRatePlanId: [BAR ID]
 *    - derivationType: AMOUNT
 *    - derivationValue: 10
 *    - If base rate is $250, derived rate = $250 + $10 = $260
 *
 * 4. Promotional Rate Plan:
 *    - name: "Early Bird -10%"
 *    - type: DERIVED
 *    - derivationType: PERCENTAGE
 *    - derivationValue: -10
 *    - If base rate is $250, promotional rate = $250 * 0.90 = $225
 *
 * See: /documents/RATE-PLAN.md for complete documentation
 */
@Entity('rate_plans')
@Index(['tenantId', 'hotelId'])
@Index(['parentRatePlanId'])
export class RatePlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column({ length: 100 })
  name: string;

  @Column({
    type: 'enum',
    enum: ['BASE', 'DERIVED'],
  })
  type: 'BASE' | 'DERIVED';

  // For DERIVED rate plans: References the parent rate plan (BASE or another DERIVED)
  @Column('uuid', { nullable: true })
  parentRatePlanId?: string;

  // How to calculate derived price from parent
  @Column({
    type: 'enum',
    enum: ['PERCENTAGE', 'AMOUNT'],
    nullable: true,
  })
  derivationType?: 'PERCENTAGE' | 'AMOUNT';

  // Derivation value:
  // - For PERCENTAGE: 4 means +4%, -10 means -10%
  // - For AMOUNT: 10 means +$10, -10 means -$10
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  derivationValue?: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'jsonb', nullable: true })
  cancellationPolicy: {
    type: 'FREE_CANCELLATION' | 'PARTIAL_REFUND' | 'NON_REFUNDABLE';
    deadlineHours?: number;
    penaltyPercent?: number;
    description?: string;
  } | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  mealPlan: 'ROOM_ONLY' | 'BREAKFAST' | 'HALF_BOARD' | 'FULL_BOARD' | 'ALL_INCLUSIVE' | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  paymentType: 'PAY_NOW' | 'PAY_AT_HOTEL' | 'DEPOSIT_REQUIRED' | null;

  @Column({ type: 'int', nullable: true })
  depositPercent: number | null;

  @Column('uuid', { nullable: true })
  @Index('idx_rate_plans_corporate_account')
  corporateAccountId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  corporateAccountName: string | null;

  @Column('uuid', { nullable: true })
  @Index('idx_rate_plans_account_id')
  accountId: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  @Index('idx_rate_plans_account_type')
  accountType: 'CORPORATE' | 'TRAVEL_AGENT' | 'GOVERNMENT' | null;

  @Column({ type: 'date', nullable: true })
  validFrom: string | null;

  @Column({ type: 'date', nullable: true })
  validTo: string | null;

  @Column({ type: 'jsonb', nullable: true })
  blackoutPeriods: Array<{ startDate: string; endDate: string; reason?: string }> | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ name: 'is_allotment_rate', type: 'boolean', default: false })
  isAllotmentRate: boolean;

  // Self-referencing relationship for parent rate plan
  @ManyToOne(() => RatePlan, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parent_rate_plan_id' })
  parentRatePlan?: RatePlan;

  // Channel mappings for this rate plan
  @OneToMany(() => ChannelRateMapping, (mapping) => mapping.ratePlan)
  channelMappings?: ChannelRateMapping[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
