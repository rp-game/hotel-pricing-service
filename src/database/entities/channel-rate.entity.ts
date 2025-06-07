import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity()
@Index('channel_rates_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('channel_rates_roomtypeid_idx', ['roomTypeId'])
@Index('channel_rates_startdate_enddate_idx', ['startDate', 'endDate'])
export class ChannelRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomTypeId: string;

  @Column({ type: 'varchar', length: 50 })
  channelName: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ type: 'enum', enum: RateAdjustmentType })
  adjustmentType: RateAdjustmentType;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  adjustmentValue: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
