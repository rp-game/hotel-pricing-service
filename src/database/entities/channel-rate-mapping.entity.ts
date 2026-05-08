import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * ChannelRateMapping Entity
 *
 * Hotel-level mapping: OTA channel → externalRateId in channel manager.
 * One mapping per (hotel, channelProvider, channelName).
 *
 * OTA targeting is encoded in rate_plans.accountIds (accountType=OTA).
 * This table only tells us which STAAH rate ID to use for a given OTA per hotel.
 */
@Entity('channel_rate_mappings')
@Index(['hotelId', 'channelProvider', 'channelName'], { unique: true })
@Index(['channelProvider', 'channelName'])
export class ChannelRateMapping {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column({ length: 50 })
  channelProvider: string;

  @Column({ length: 100 })
  channelName: string;

  @Column({ length: 100, nullable: true })
  externalRateId?: string;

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
