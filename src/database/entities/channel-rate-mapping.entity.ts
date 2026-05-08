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
import { RatePlan } from './rate-plan.entity';

/**
 * ChannelRateMapping Entity
 *
 * Rate-plan-level markup config for OTA channels.
 * Key: (ratePlanId, channelName) — one markup per rate plan per OTA.
 *
 * externalRateId is owned by channel-service CMSRateMapping (not duplicated here).
 */
@Entity('channel_rate_mappings')
@Index(['ratePlanId', 'channelName'], { unique: true })
export class ChannelRateMapping {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid')
  ratePlanId: string;

  @ManyToOne(() => RatePlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rate_plan_id' })
  ratePlan: RatePlan;

  @Column({ length: 100 })
  channelName: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'jsonb', nullable: true })
  pricingConfig?: {
    markupType?: 'PERCENTAGE' | 'FIXED';
    markupValue?: number;
    minRate?: number;
    maxRate?: number;
    commissionIncluded?: boolean;
  };

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
