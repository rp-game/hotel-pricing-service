import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('rate_plan_extension_log')
@Index('idx_rate_plan_extension_log_tenant_hotel_created', ['tenantId', 'hotelId', 'createdAt'])
@Index('idx_rate_plan_extension_log_rate_plan', ['ratePlanId'])
@Index('idx_rate_plan_extension_log_run', ['runId'])
export class RatePlanExtensionLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  runId: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  ratePlanId: string;

  @Column({ type: 'varchar', length: 200 })
  ratePlanCode: string;

  @Column({ type: 'varchar', length: 20 })
  source: 'CRON' | 'MANUAL';

  @Column({ type: 'varchar', length: 50 })
  status: string;

  @Column({ type: 'uuid', nullable: true })
  templatePricingId: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  templateLabel: string | null;

  @Column({ type: 'jsonb', nullable: true })
  templateSnapshot: Record<string, any> | null;

  @Column({ type: 'uuid', array: true, default: () => "'{}'" })
  createdPricingIds: string[];

  @Column({ type: 'date', nullable: true })
  extendedFrom: string | null;

  @Column({ type: 'date', nullable: true })
  extendedTo: string | null;

  @Column({ type: 'int', default: 0 })
  rowsCreated: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  performedBy: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  performedByName: string | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  undoneAt: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  undoneBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  undoExpiresAt: Date | null;

  @Column({ type: 'timestamptz' })
  startedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
