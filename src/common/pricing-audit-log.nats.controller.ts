import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PricingAuditService } from './pricing-audit.service';
import {
  ListPricingAuditLogRequest,
  ListPricingAuditLogResponse,
} from '@hotel/contracts/pricing/nats';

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
  async list(@Payload() payload: ListPricingAuditLogRequest): Promise<ListPricingAuditLogResponse> {
    this.logger.log(`Listing pricing audit log for tenant ${payload.tenantId}`);
    return this.auditService.list(payload);
  }
}
