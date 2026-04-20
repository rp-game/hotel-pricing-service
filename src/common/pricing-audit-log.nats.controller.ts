import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PricingAuditService } from './pricing-audit.service';
import {
  ListPricingAuditLogRequest,
  ListPricingAuditLogResponse,
} from '@hotel/contracts/pricing/nats';
import { NatsResponse } from '@hotel/contracts/common';

@Controller()
export class PricingAuditLogNatsController {
  private readonly logger = new Logger(PricingAuditLogNatsController.name);

  constructor(private readonly auditService: PricingAuditService) {}

  /**
   * @nats_pattern pricing.audit-log.list
   * @request ListPricingAuditLogRequest
   * @response ListPricingAuditLogResponse
   */
  @MessagePattern('pricing.audit-log.list')
  async list(@Payload() payload: ListPricingAuditLogRequest): Promise<NatsResponse<ListPricingAuditLogResponse>> {
    this.logger.log(`Listing pricing audit log for tenant ${payload.tenantId}`);
    try {
      const data = await this.auditService.list(payload);
      return { success: true, data };
    } catch (error) {
      this.logger.error('Failed to list pricing audit log', error);
      return { success: false, error: error?.message || 'Failed to list pricing audit log' };
    }
  }
}
