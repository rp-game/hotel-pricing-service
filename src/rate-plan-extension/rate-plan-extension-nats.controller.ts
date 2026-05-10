import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RatePlanExtensionService } from './rate-plan-extension.service';

@Controller()
export class RatePlanExtensionNatsController {
  private readonly logger = new Logger(RatePlanExtensionNatsController.name);

  constructor(private readonly service: RatePlanExtensionService) {}

  @MessagePattern('pricing.rate-plan.extend.one')
  async handleExtendOne(@Payload() data: any) {
    try {
      const log = await this.service.extendManual({
        tenantId: data.tenantId,
        ratePlanId: data.ratePlanId,
        performedBy: data.performedBy,
        performedByName: data.performedByName,
        reason: data.reason,
      });
      return { success: true, data: log };
    } catch (err: any) {
      this.logger.warn(`extend.one failed: ${err?.message}`);
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rate-plan.extend.undo')
  async handleUndo(@Payload() data: any) {
    try {
      const log = await this.service.undo({
        tenantId: data.tenantId,
        logId: data.logId,
        performedBy: data.performedBy,
        performedByName: data.performedByName,
      });
      return { success: true, data: log };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rate-plan.extend.coverage')
  async handleCoverage(@Payload() data: any) {
    try {
      const result = await this.service.getCoverage(data.tenantId, data.hotelId);
      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.coverage')
  async handleWeeklyCoverage(@Payload() data: any) {
    try {
      const result = await this.service.getWeeklyCoverage(data.tenantId, data.hotelId);
      return { success: true, data: result };
    } catch (err: any) {
      this.logger.warn(`weekly.coverage failed: ${err?.message}`);
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rate-plan.extend.logs')
  async handleLogs(@Payload() data: any) {
    try {
      const result = await this.service.getLogs(data);
      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rate-plan.extend.runs')
  async handleRuns(@Payload() data: any) {
    try {
      const result = await this.service.getRuns(data ?? {});
      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rate-plan.extend.health')
  async handleHealth() {
    try {
      const result = await this.service.getHealth();
      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }
}
