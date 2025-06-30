import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity()
@Index('promotions_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('promotions_code_idx', ['code'], { unique: true })
@Index('promotions_startdate_enddate_idx', ['startDate', 'endDate'])
@Index('promotions_isactive_idx', ['isActive'])
export class Promotion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ type: 'enum', enum: RateAdjustmentType })
  discountType: RateAdjustmentType;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  discountValue: number;

  @Column({ type: 'jsonb', nullable: true })
  applicableRoomTypes: string[];

  @Column({ type: 'jsonb', nullable: true })
  applicableChannels: string[];

  @Column({ type: 'int', nullable: true })
  minimumStay: number;

  @Column({ type: 'int', nullable: true })
  maximumStay: number;

  @Column({ type: 'int', nullable: true })
  minimumAdvanceBookingDays: number;

  @Column({ type: 'int', nullable: true })
  maximumAdvanceBookingDays: number;

  @Column({ type: 'jsonb', nullable: true })
  blackoutDates: Date[];

  @Column({ type: 'int', default: 0 })
  usageLimit: number;

  @Column({ type: 'int', default: 0 })
  usageCount: number;

  @Column({ type: 'jsonb', nullable: true })
  conditions: {
    minNights?: number;
    minGuests?: number;
    roomTypes?: string[];
    channels?: string[];
  };

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
