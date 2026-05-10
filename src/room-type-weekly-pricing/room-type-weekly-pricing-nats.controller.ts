import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  BootstrapFromBaseRateRequest as BootstrapWeeklyReq,
  BulkSetWeekRequest,
  ExecuteRepeatRequest,
  ListWeeklyRequest,
  PreviewRepeatRequest,
  SoftDeleteWeekRequest,
  UpsertWeekRequest,
} from '@hotel/contracts/pricing';
import { RoomTypeWeeklyPricingService } from './room-type-weekly-pricing.service';

@Controller()
export class RoomTypeWeeklyPricingNatsController {
  private readonly logger = new Logger(RoomTypeWeeklyPricingNatsController.name);

  constructor(private readonly service: RoomTypeWeeklyPricingService) {}

  @MessagePattern('pricing.weekly.list')
  async list(@Payload() payload: ListWeeklyRequest) {
    try {
      return { success: true, data: await this.service.listWeeks(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.upsertWeek')
  async upsertWeek(@Payload() payload: UpsertWeekRequest) {
    try {
      return { success: true, data: await this.service.upsertWeek(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.previewRepeat')
  async previewRepeat(@Payload() payload: PreviewRepeatRequest) {
    try {
      return { success: true, data: await this.service.previewRepeat(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.executeRepeat')
  async executeRepeat(@Payload() payload: ExecuteRepeatRequest) {
    try {
      return { success: true, data: await this.service.executeRepeat(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.softDelete')
  async softDelete(@Payload() payload: SoftDeleteWeekRequest) {
    try {
      return { success: true, data: await this.service.softDelete(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.bulkSetWeek')
  async bulkSetWeek(@Payload() payload: BulkSetWeekRequest) {
    try {
      return { success: true, data: await this.service.bulkSetWeek(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.weekly.bootstrapFromBaseRate')
  async bootstrapFromBaseRate(@Payload() payload: BootstrapWeeklyReq) {
    try {
      return { success: true, data: await this.service.bootstrapFromBaseRate(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }
}
