import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ChannelPricingService } from './channel-pricing.service';
import { UpdateChannelPricingConfigDto } from './dto/update-channel-pricing-config.dto';
import {
  GetChannelRateMappingRequest,
  GetChannelRateMappingNatsResponse,
  GetChannelMappingsByRatePlanRequest,
  GetChannelMappingsByRatePlanNatsResponse,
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
      this.logger.log(`NATS: Getting channel rate mapping ${data.id}`);

      const mapping = await this.service.getChannelRateMapping(data.id, data.tenantId);

      return NatsResponseHelper.success({ data: mapChannelRateMappingToContract(mapping) });
    } catch (error) {
      this.logger.error(`NATS: Error getting channel rate mapping: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.getByRatePlan')
  async getByRatePlan(@Payload() data: GetChannelMappingsByRatePlanRequest): Promise<GetChannelMappingsByRatePlanNatsResponse> {
    try {
      this.logger.log(`NATS: Getting channel mappings for rate plan ${data.ratePlanId}`);

      const mappings = await this.service.getByRatePlan(data.ratePlanId, data.tenantId);

      return NatsResponseHelper.success({ data: mapChannelRateMappingsToContract(mappings) });
    } catch (error) {
      this.logger.error(`NATS: Error getting channel mappings: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.channel-pricing.updateConfig')
  async updateConfig(
    @Payload() data: UpdateChannelPricingConfigRequest,
  ): Promise<UpdateChannelPricingConfigNatsResponse> {
    try {
      this.logger.log(`NATS: Updating pricing config for channel mapping ${data.id}`);

      const { id, tenantId, ...dto } = data;
      const mapping = await this.service.updatePricingConfig(id, tenantId, dto as UpdateChannelPricingConfigDto);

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
      this.logger.log(`NATS: Clearing pricing config for channel mapping ${data.id}`);

      const mapping = await this.service.clearPricingConfig(data.id, data.tenantId);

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
