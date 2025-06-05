import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('promotions')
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

  @Column({ type: 'varchar', length: 20 })
  discountType: 'percentage' | 'fixed';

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

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
