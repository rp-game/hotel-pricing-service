import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ChannelPricingService } from './channel-pricing.service';
import {
  GetChannelRateMappingRequest,
  GetChannelRateMappingNatsResponse,
  GetChannelMappingsByHotelRequest,
  GetChannelMappingsByHotelNatsResponse,
  GetOtaChannelsRequest,
  GetOtaChannelsNatsResponse,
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
      this.logger.error(`NATS: Error getting channel rate mapping: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.getByHotel')
  async getByHotel(@Payload() data: GetChannelMappingsByHotelRequest): Promise<GetChannelMappingsByHotelNatsResponse> {
    try {
      const mappings = await this.service.getByHotel(data.hotelId, data.tenantId, data.channelProvider);
      return NatsResponseHelper.success(mapChannelRateMappingsToContract(mappings));
    } catch (error) {
      this.logger.error(`NATS: Error getting channel mappings by hotel: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.getOtaChannels')
  async getOtaChannels(@Payload() data: GetOtaChannelsRequest): Promise<GetOtaChannelsNatsResponse> {
    try {
      const channels = await this.service.getOtaChannels(data.hotelId, data.tenantId);
      return NatsResponseHelper.success(channels);
    } catch (error) {
      this.logger.error(`NATS: Error getting OTA channels: ${error.message}`);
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
      this.logger.error(`NATS: Error updating pricing config: ${error.message}`);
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
      this.logger.error(`NATS: Error clearing pricing config: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
