import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ChannelPricingService } from './channel-pricing.service';
import {
  GetChannelRateMappingRequest,
  GetChannelRateMappingNatsResponse,
  GetChannelMappingsByRatePlanRequest,
  GetChannelMappingsByRatePlanNatsResponse,
  UpsertChannelMarkupRequest,
  UpsertChannelMarkupNatsResponse,
  DeleteChannelMarkupRequest,
  DeleteChannelMarkupNatsResponse,
  CalculateForOtaRequest,
  CalculateForOtaNatsResponse,
  UpdateChannelPricingConfigRequest,
  UpdateChannelPricingConfigNatsResponse,
  ClearChannelPricingConfigRequest,
  ClearChannelPricingConfigNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { mapChannelRateMappingToContract, mapChannelRateMappingsToContract } from '../common/contract-type-converters';

@Controller()
export class ChannelPricingNatsController {
  private readonly logger = new Logger(ChannelPricingNatsController.name);

  constructor(private readonly service: ChannelPricingService) {}

  @MessagePattern('pricing.channel-pricing.getMapping')
  async getMapping(@Payload() data: GetChannelRateMappingRequest): Promise<GetChannelRateMappingNatsResponse> {
    try {
      const mapping = await this.service.getChannelRateMapping(data.id, data.tenantId);
      return NatsResponseHelper.success({ data: mapChannelRateMappingToContract(mapping) });
    } catch (error) {
      this.logger.error(`NATS getMapping error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.getByRatePlan')
  async getByRatePlan(@Payload() data: GetChannelMappingsByRatePlanRequest): Promise<GetChannelMappingsByRatePlanNatsResponse> {
    try {
      const mappings = await this.service.getByRatePlan(data.ratePlanId, data.tenantId, data.channelName);
      return NatsResponseHelper.success(mapChannelRateMappingsToContract(mappings));
    } catch (error) {
      this.logger.error(`NATS getByRatePlan error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.upsertMarkup')
  async upsertMarkup(@Payload() data: UpsertChannelMarkupRequest): Promise<UpsertChannelMarkupNatsResponse> {
    try {
      const mapping = await this.service.upsertMarkup(
        data.ratePlanId, data.channelName, data.tenantId, data.hotelId, data.pricingConfig,
      );
      return NatsResponseHelper.success({
        data: mapChannelRateMappingToContract(mapping),
        message: 'Channel markup configuration saved',
      });
    } catch (error) {
      this.logger.error(`NATS upsertMarkup error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.deleteMarkup')
  async deleteMarkup(@Payload() data: DeleteChannelMarkupRequest): Promise<DeleteChannelMarkupNatsResponse> {
    try {
      await this.service.deleteMarkup(data.id, data.tenantId);
      return NatsResponseHelper.success({ message: 'Channel markup configuration deleted' });
    } catch (error) {
      this.logger.error(`NATS deleteMarkup error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.rates.calculateForOTA')
  async calculateForOTA(@Payload() data: CalculateForOtaRequest): Promise<CalculateForOtaNatsResponse> {
    try {
      const result = await this.service.calculateForOta(
        data.ratePlanId, data.roomTypeId, data.hotelId,
        data.channelName, data.tenantId, data.checkInDate, data.checkOutDate,
      );
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS calculateForOTA error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.updateConfig')
  async updateConfig(
    @Payload() data: UpdateChannelPricingConfigRequest,
  ): Promise<UpdateChannelPricingConfigNatsResponse> {
    try {
      const mapping = await this.service.updatePricingConfig(data.id, data.tenantId, data, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({
        data: mapChannelRateMappingToContract(mapping),
        message: 'Channel pricing configuration updated successfully',
      });
    } catch (error) {
      this.logger.error(`NATS updateConfig error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.clearConfig')
  async clearConfig(@Payload() data: ClearChannelPricingConfigRequest): Promise<ClearChannelPricingConfigNatsResponse> {
    try {
      const mapping = await this.service.clearPricingConfig(data.id, data.tenantId, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({
        data: mapChannelRateMappingToContract(mapping),
        message: 'Channel pricing configuration cleared successfully',
      });
    } catch (error) {
      this.logger.error(`NATS clearConfig error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
