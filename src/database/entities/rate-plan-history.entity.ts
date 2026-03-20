import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('rate_plan_history')
@Index('idx_rate_plan_history_tenant_hotel_created', ['tenantId', 'hotelId', 'createdAt'])
@Index('idx_rate_plan_history_rate_plan_id', ['ratePlanId'])
export class RatePlanHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  ratePlanId: string;

  @Column({ type: 'varchar', length: 200 })
  ratePlanName: string;

  @Column({ type: 'varchar', length: 30 })
  action: string;

  @Column({ type: 'jsonb', nullable: true })
  previousData: Record<string, any>;

  @Column({ type: 'jsonb', nullable: true })
  newData: Record<string, any>;

  @Column({ type: 'uuid' })
  performedBy: string;

  @Column({ type: 'varchar', length: 255 })
  performedByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
