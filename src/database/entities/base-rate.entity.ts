import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('base_rates')
export class BaseRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomTypeId: string;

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

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
