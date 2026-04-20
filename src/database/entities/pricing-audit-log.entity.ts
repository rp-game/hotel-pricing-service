import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('pricing_audit_log')
@Index('idx_pricing_audit_log_tenant_hotel_created', ['tenantId', 'hotelId', 'createdAt'])
@Index('idx_pricing_audit_log_resource', ['resourceType', 'resourceId'])
export class PricingAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'varchar', length: 50 })
  resourceType: string;

  @Column({ type: 'uuid', nullable: true })
  resourceId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  resourceName: string | null;

  @Column({ type: 'varchar', length: 30 })
  action: string;

  @Column({ type: 'jsonb', nullable: true })
  previousData: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  newData: Record<string, any> | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  performedBy: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  performedByName: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
