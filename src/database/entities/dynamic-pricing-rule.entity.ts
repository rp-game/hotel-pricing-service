import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('dynamic_pricing_rules')
export class DynamicPricingRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid', nullable: true })
  roomTypeId: string;

  @Column({ type: 'varchar', length: 50 })
  ruleType: 'occupancy' | 'last-minute' | 'advance-booking';

  @Column({ type: 'jsonb' })
  ruleConfig: any;

  @Column({ type: 'varchar', length: 20 })
  adjustmentType: 'percentage' | 'fixed';

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  adjustmentValue: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'int', default: 0 })
  priority: number;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
