import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';

/**
 * ExtraPersonCharge Entity
 *
 * Represents additional charges when occupancy exceeds standard capacity.
 * Part of Layer 2 (Advanced Pricing).
 *
 * Purpose:
 * - Store extra person pricing rules per room type
 * - Define standard occupancy vs max occupancy
 * - Set different charges for adults vs children
 *
 * Example:
 * - Room Type "Deluxe": standard 2 people, max 4 people
 * - Extra adult: +200,000 VND/night
 * - Extra child: +100,000 VND/night (under 12 years old)
 */
@Entity('extra_person_charges')
@Index(['tenantId', 'hotelId'])
@Index(['roomTypeId'])
@Unique(['tenantId', 'hotelId', 'roomTypeId'])
export class ExtraPersonCharge {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  hotelId: string;

  @Column('uuid', {
    comment: 'Reference to room type in inventory service',
  })
  roomTypeId: string;

  @Column({
    type: 'int',
    comment: 'Standard occupancy (base price includes this many people)',
  })
  standardOccupancy: number;

  @Column({
    type: 'int',
    comment: 'Maximum allowed occupancy',
  })
  maxOccupancy: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    comment: 'Extra charge per adult beyond standard occupancy',
  })
  extraAdultCharge: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    comment: 'Extra charge per child beyond standard occupancy',
  })
  extraChildCharge?: number;

  @Column({
    type: 'int',
    default: 12,
    comment: 'Children are defined as under this age',
  })
  childMaxAge: number;

  @Column({
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
