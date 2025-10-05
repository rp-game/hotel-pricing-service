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
import { RatePlanPricing } from './rate-plan-pricing.entity';

/**
 * ChannelRateOverride Entity
 *
 * Stores channel-specific price overrides for base rates.
 * Allows different prices for different OTA channels (Booking.com, Agoda, Expedia, etc.)
 *
 * Example:
 * - BaseRate: $250 (default price for all channels)
 * - Override for Booking.com: $260
 * - Override for Agoda: $240
 * - Expedia uses BaseRate: $250 (no override)
 */
@Entity('channel_rate_overrides')
@Index(['baseRateId', 'channelName'], { unique: true })
export class ChannelRateOverride {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  baseRateId: string;

  @Column({ length: 50 })
  channelProvider: string; // 'STAAH', 'DIRECT', 'EXPEDIA_API', etc.

  @Column({ length: 100 })
  channelName: string; // 'Booking.com', 'Agoda', 'Expedia', 'Direct', etc.

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  overridePrice: number;

  @Column({ length: 3 })
  currency: string; // 'USD', 'EUR', 'VND', etc.

  @Column({ default: true })
  isActive: boolean;

  @ManyToOne(() => RatePlanPricing, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'base_rate_id' })
  baseRate: RatePlanPricing;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
