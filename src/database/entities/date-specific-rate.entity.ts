import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('date_specific_rates')
@Index('date_specific_rates_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('date_specific_rates_roomtypeid_idx', ['roomTypeId'])
@Index('date_specific_rates_date_idx', ['date'])
@Index('date_specific_rates_unique_date', ['tenantId', 'hotelId', 'roomTypeId', 'date'], { unique: true })
export class DateSpecificRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomTypeId: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  rate: number;

  @Column({ type: 'varchar', length: 10, default: 'USD' })
  currency: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
