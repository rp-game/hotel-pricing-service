import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';

@Entity('meal_plan_rates')
@Index(['tenantId', 'hotelId'])
@Index(['roomTypeId'])
@Unique(['tenantId', 'hotelId', 'roomTypeId', 'mealPlanType'])
export class MealPlanRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid', { comment: 'Reference to room type in inventory service' })
  roomTypeId: string;

  @Column({
    type: 'varchar',
    length: 50,
    comment: 'Meal plan type: RO (Room Only), BB (Bed & Breakfast), HB (Half Board), FB (Full Board), AI (All Inclusive)',
  })
  mealPlanType: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    comment: 'Additional charge for this meal plan',
  })
  additionalCharge: number;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
