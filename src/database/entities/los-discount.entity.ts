import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';

@Entity('los_discounts')
@Index(['tenantId', 'hotelId'])
@Index(['roomTypeId'])
@Unique(['tenantId', 'hotelId', 'roomTypeId', 'minNights'])
export class LosDiscount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid', { nullable: true, comment: 'Null means applies to all room types' })
  roomTypeId?: string;

  @Column({ type: 'int', comment: 'Minimum number of nights to qualify for discount' })
  minNights: number;

  @Column({ type: 'int', nullable: true, comment: 'Maximum number of nights (optional)' })
  maxNights?: number;

  @Column({
    type: 'varchar',
    length: 20,
    comment: 'Discount type: PERCENTAGE or FIXED',
  })
  discountType: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    comment: 'Discount value (percentage or fixed amount)',
  })
  discountValue: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency: string;

  @Column({ type: 'date', nullable: true, comment: 'Start date (optional)' })
  validFrom?: Date;

  @Column({ type: 'date', nullable: true, comment: 'End date (optional)' })
  validTo?: Date;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
