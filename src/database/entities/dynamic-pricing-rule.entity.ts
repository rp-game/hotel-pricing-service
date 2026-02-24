import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity()
@Index('dynamic_pricing_rules_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('dynamic_pricing_rules_roomtypeid_idx', ['roomTypeId'])
@Index('dynamic_pricing_rules_ruletype_idx', ['ruleType'])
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
  ruleType: 'occupancy' | 'last-minute' | 'advance-booking' | 'length-of-stay';

  @Column({ type: 'jsonb' })
  ruleConfig: any;

  @Column({ type: 'enum', enum: RateAdjustmentType })
  adjustmentType: RateAdjustmentType;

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
