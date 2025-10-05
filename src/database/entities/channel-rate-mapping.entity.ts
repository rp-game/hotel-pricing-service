import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { RatePlan } from './rate-plan.entity';

/**
 * ChannelRateMapping Entity
 *
 * Maps PMS rate plans to specific OTA channels and their external rate IDs.
 * Replaces the previous ChannelRateOverride concept with industry-standard
 * rate plan mapping approach used by all major channel managers.
 *
 * Key Concepts:
 * - One rate plan can be mapped to multiple channels (e.g., "BAR" → Expedia, Direct)
 * - Different rate plans can target different channels (e.g., "BAR + 4%" → Booking.com only)
 * - Supports both channel manager (STAAH) and direct API integrations
 *
 * Examples:
 * 1. Base Rate Plan → Multiple Channels:
 *    RatePlan: "Best Available Rate" (BASE, $250)
 *    └─ ChannelRateMapping 1: STAAH → Expedia
 *    └─ ChannelRateMapping 2: STAAH → Direct Booking
 *    └─ ChannelRateMapping 3: STAAH → Hotels.com
 *
 * 2. Channel-Specific Derived Rate Plans:
 *    RatePlan: "BAR + 4%" (DERIVED, $260)
 *    └─ ChannelRateMapping: STAAH → Booking.com (externalRateId: "STAAH194181")
 *
 *    RatePlan: "BAR - 4%" (DERIVED, $240)
 *    └─ ChannelRateMapping: STAAH → Agoda (externalRateId: "STAAH194182")
 *
 * 3. Direct API Integration:
 *    RatePlan: "Premium Package"
 *    └─ ChannelRateMapping: EXPEDIA_API → Expedia (externalRateId: "EAN_RATE_123")
 *
 * Architecture Flow:
 * PMS creates rate → RatePlan defines pricing → ChannelRateMapping determines
 * which OTA receives which price → Channel Service syncs to OTAs
 *
 * See: /documents/RATE-PLAN.md for complete documentation
 */
@Entity('channel_rate_mappings')
@Index(['ratePlanId', 'channelProvider', 'channelName'], { unique: true })
@Index(['channelProvider', 'channelName'])
export class ChannelRateMapping {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  ratePlanId: string;

  // Channel provider type (e.g., 'STAAH', 'SITEMINDER', 'CLOUDBEDS', 'EXPEDIA_API', 'DIRECT')
  @Column({ length: 50 })
  channelProvider: string;

  // OTA channel name (e.g., 'Booking.com', 'Agoda', 'Expedia', 'Hotels.com', 'Direct')
  @Column({ length: 100 })
  channelName: string;

  // External rate plan ID in the channel manager or OTA system
  // For STAAH: rate_id from STAAH API (e.g., "436399")
  // For Siteminder: Siteminder rate code
  // For Direct API: OTA's rate plan ID
  @Column({ length: 100, nullable: true })
  externalRateId?: string;

  @Column({ default: true })
  isActive: boolean;

  // Channel-specific pricing configuration
  // Used to adjust rates for specific channels (markup, commission, min/max rates)
  @Column({ type: 'jsonb', nullable: true })
  pricingConfig?: {
    markupType?: 'PERCENTAGE' | 'FIXED';
    markupValue?: number;
    minRate?: number;
    maxRate?: number;
    commissionIncluded?: boolean;
  };

  @ManyToOne(() => RatePlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rate_plan_id' })
  ratePlan: RatePlan;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
