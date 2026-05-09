import { Controller, Logger } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';
import { ChannelPricingService } from './channel-pricing.service';
import {
  CalculateForOtaRequest,
  CalculateForOtaNatsResponse,
  CalculateForOtaBatchRequest,
  CalculateForOtaBatchNatsResponse,
} from '@hotel/contracts/pricing';
import type { ChannelDistributionUpdatedEvent } from '@hotel/contracts/channel';
import { NatsResponseHelper } from '../common/nats-response.helper';

@Controller()
export class ChannelPricingNatsController {
  private readonly logger = new Logger(ChannelPricingNatsController.name);

  constructor(private readonly service: ChannelPricingService) {}

  @MessagePattern('pricing.rates.calculateForOTA')
  async calculateForOTA(
    @Payload() data: CalculateForOtaRequest & { failOnMissingMarkup?: boolean },
  ): Promise<CalculateForOtaNatsResponse> {
    try {
      const result = await this.service.calculateForOta(
        data.ratePlanId,
        data.roomTypeId,
        data.hotelId,
        data.channelName,
        data.tenantId,
        data.checkInDate,
        data.checkOutDate,
        { failOnMissingMarkup: data.failOnMissingMarkup },
      );
      return NatsResponseHelper.success(result);
    } catch (error: any) {
      this.logger.error(`NATS calculateForOTA error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.rates.calculateForOTA.batch')
  async calculateForOtaBatch(
    @Payload() data: CalculateForOtaBatchRequest,
  ): Promise<CalculateForOtaBatchNatsResponse> {
    try {
      const result = await this.service.calculateForOtaBatch(data);
      return NatsResponseHelper.success(result);
    } catch (error: any) {
      this.logger.error(`NATS calculateForOTA.batch error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @EventPattern('channel.distribution.updated')
  async onDistributionUpdated(@Payload() data: ChannelDistributionUpdatedEvent) {
    try {
      this.service.invalidateMarkupCache(data.ratePlanId, data.channelName);
    } catch (err: any) {
      this.logger.warn(`onDistributionUpdated error: ${err?.message ?? err}`);
    }
  }
}
