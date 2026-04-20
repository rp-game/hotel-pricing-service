import { Injectable, Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { PricingAuditLog } from '../database/entities/pricing-audit-log.entity';
import { AuditCategory, AuditSeverity } from '@hotel/contracts/audit';
import {
  RecordPricingAuditParams,
  ListPricingAuditLogRequest,
  ListPricingAuditLogResponse,
  PricingAuditLogEntry,
} from '@hotel/contracts/pricing/nats';

@Injectable()
export class PricingAuditService {
  private readonly logger = new Logger(PricingAuditService.name);

  constructor(
    @InjectRepository(PricingAuditLog)
    private readonly auditLogRepository: Repository<PricingAuditLog>,
    @Inject('AUDIT_NATS')
    private readonly natsClient: ClientProxy,
  ) {}

  async record(params: RecordPricingAuditParams): Promise<void> {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          tenantId: params.tenantId,
          hotelId: params.hotelId,
          resourceType: params.resourceType,
          resourceId: params.resourceId ?? null,
          resourceName: params.resourceName ?? null,
          action: params.action,
          previousData: params.previousData ?? null,
          newData: params.newData ?? null,
          performedBy: params.performedBy ?? null,
          performedByName: params.performedByName ?? null,
        }),
      );

      const resourceLabel = params.resourceName ?? params.resourceId ?? params.resourceType;
      const actionVerbs: Record<string, { vi: string; en: string }> = {
        CREATED: { vi: 'tạo', en: 'created' },
        UPDATED: { vi: 'cập nhật', en: 'updated' },
        DELETED: { vi: 'xóa', en: 'deleted' },
        ACTIVATED: { vi: 'kích hoạt', en: 'activated' },
        DEACTIVATED: { vi: 'vô hiệu hóa', en: 'deactivated' },
      };
      const verb = actionVerbs[params.action] ?? { vi: params.action, en: params.action };
      const actor = params.performedByName ?? params.performedBy ?? 'System';

      this.natsClient.emit('audit.activity', {
        tenantId: params.tenantId,
        hotelId: params.hotelId,
        userId: params.performedBy,
        userName: params.performedByName,
        service: 'pricing',
        category: AuditCategory.CONFIGURATION,
        action: `${params.resourceType.toUpperCase()}_${params.action}`,
        severity: params.action === 'DELETED' ? AuditSeverity.CRITICAL : AuditSeverity.WARNING,
        resource: params.resourceType,
        resourceId: params.resourceId,
        resourceName: params.resourceName,
        descriptionVi: `${actor} đã ${verb.vi} ${params.resourceType} '${resourceLabel}'`,
        descriptionEn: `${actor} ${verb.en} ${params.resourceType} '${resourceLabel}'`,
        metadata: { previousData: params.previousData, newData: params.newData },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error(`Failed to record audit log for ${params.resourceType} ${params.action}:`, error);
    }
  }

  async list(params: ListPricingAuditLogRequest): Promise<ListPricingAuditLogResponse> {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 100);
    const skip = (page - 1) * limit;

    const where: FindOptionsWhere<PricingAuditLog> = { tenantId: params.tenantId };
    if (params.hotelId) where.hotelId = params.hotelId;
    if (params.resourceType) where.resourceType = params.resourceType;
    if (params.resourceId) where.resourceId = params.resourceId;
    if (params.action) where.action = params.action;
    if (params.from && params.to) {
      where.createdAt = Between(new Date(params.from), new Date(params.to));
    } else if (params.from) {
      where.createdAt = MoreThanOrEqual(new Date(params.from));
    } else if (params.to) {
      where.createdAt = LessThanOrEqual(new Date(params.to));
    }

    const [data, total] = await this.auditLogRepository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    const entries: PricingAuditLogEntry[] = data.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      hotelId: row.hotelId,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      resourceName: row.resourceName,
      action: row.action,
      previousData: row.previousData,
      newData: row.newData,
      performedBy: row.performedBy,
      performedByName: row.performedByName,
      createdAt: row.createdAt,
    }));

    return { data: entries, total, page, limit };
  }
}
