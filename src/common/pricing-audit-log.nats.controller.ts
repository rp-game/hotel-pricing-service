import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PricingAuditService } from './pricing-audit.service';
import {
  ListPricingAuditLogRequest,
  ListPricingAuditLogResponse,
} from '@hotel/contracts/pricing/nats';
import { NatsResponseHelper, NatsResponse } from './nats-response.helper';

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
      return NatsResponseHelper.success(data);
    } catch (error) {
      this.logger.error('Failed to list pricing audit log', error);
      return NatsResponseHelper.fromError(error);
    }
  }
}
