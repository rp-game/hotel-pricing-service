import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('rate_plan_extension_run')
@Index('idx_rate_plan_extension_run_started', ['startedAt'])
export class RatePlanExtensionRun {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  source: 'CRON' | 'MANUAL';

  @Column({ type: 'varchar', length: 20 })
  status: 'RUNNING' | 'COMPLETED' | 'PARTIAL' | 'FAILED';

  @Column({ type: 'int', default: 0 })
  totalPlans: number;

  @Column({ type: 'int', default: 0 })
  successCount: number;

  @Column({ type: 'int', default: 0 })
  skippedCount: number;

  @Column({ type: 'int', default: 0 })
  failedCount: number;

  @Column({ type: 'text', nullable: true })
  triggerNote: string | null;

  @Column({ type: 'timestamptz' })
  startedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
