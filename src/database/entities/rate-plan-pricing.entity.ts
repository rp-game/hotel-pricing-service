import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { RatePlan } from './rate-plan.entity';

/**
 * RatePlanPricing Entity
 *
 * Represents detailed pricing for rate plans with date ranges and day-of-week pricing.
 * This is Layer 2 - Advanced pricing per rate plan.
 *
 * Purpose:
 * - Store detailed pricing for each rate plan
 * - Support date ranges (seasonal pricing)
 * - Support day-of-week pricing (Monday-Sunday)
 * - Support occupancy and length-of-stay rules
 *
 * Architecture: rate_plan_pricing belongs to a rate plan (NOT independent)
 *
 * Example:
 * - Rate Plan "Early Bird" for room "Deluxe"
 * - Summer season (Jun 1 - Aug 31)
 * - Mon-Thu: 1,500,000 VND, Fri-Sun: 1,800,000 VND
 *
 * Previously named: BaseRate (renamed for clarity)
 * See: /documents/PRICING-REFACTOR-PLAN.md
 */
@Entity('rate_plan_pricing')
@Index('base_rates_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('base_rates_roomtypeid_idx', ['roomTypeId'])
@Index('base_rates_startdate_enddate_idx', ['startDate', 'endDate'])
@Index('base_rates_rate_plan_idx', ['ratePlanId'])
export class RatePlanPricing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomTypeId: string;

  @Column({ type: 'uuid' })
  ratePlanId: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  mondayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  tuesdayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  wednesdayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  thursdayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  fridayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  saturdayPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  sundayPrice: number;

  @Column({ type: 'jsonb', nullable: true })
  occupancyRules: any;

  @Column({ type: 'jsonb', nullable: true })
  lengthOfStayRules: any;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'varchar', length: 16, default: 'cron' })
  source: 'cron' | 'manual';

  @ManyToOne(() => RatePlan)
  @JoinColumn({ name: 'rate_plan_id' })
  ratePlan: RatePlan;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
