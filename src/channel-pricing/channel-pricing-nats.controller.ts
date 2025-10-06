import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ChannelPricingService } from './channel-pricing.service';
import { UpdateChannelPricingConfigDto } from './dto/update-channel-pricing-config.dto';

@Controller()
export class ChannelPricingNatsController {
  private readonly logger = new Logger(ChannelPricingNatsController.name);

  constructor(private readonly service: ChannelPricingService) {}

  @MessagePattern('pricing.channel-pricing.getMapping')
  async getMapping(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Getting channel rate mapping ${data.id}`);

      const mapping = await this.service.getChannelRateMapping(data.id, data.tenantId);

      return {
        success: true,
        data: mapping,
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting channel rate mapping: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.channel-pricing.getByRatePlan')
  async getByRatePlan(@Payload() data: { ratePlanId: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Getting channel mappings for rate plan ${data.ratePlanId}`);

      const mappings = await this.service.getByRatePlan(data.ratePlanId, data.tenantId);

      return {
        success: true,
        data: mappings,
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting channel mappings: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.channel-pricing.updateConfig')
  async updateConfig(
    @Payload() data: { id: string; tenantId: string } & UpdateChannelPricingConfigDto,
  ) {
    try {
      this.logger.log(`NATS: Updating pricing config for channel mapping ${data.id}`);

      const { id, tenantId, ...dto } = data;
      const mapping = await this.service.updatePricingConfig(id, tenantId, dto);

      return {
        success: true,
        data: mapping,
        message: 'Channel pricing configuration updated successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating pricing config: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @MessagePattern('pricing.channel-pricing.clearConfig')
  async clearConfig(@Payload() data: { id: string; tenantId: string }) {
    try {
      this.logger.log(`NATS: Clearing pricing config for channel mapping ${data.id}`);

      const mapping = await this.service.clearPricingConfig(data.id, data.tenantId);

      return {
        success: true,
        data: mapping,
        message: 'Channel pricing configuration cleared successfully',
      };
    } catch (error) {
      this.logger.error(`NATS: Error clearing pricing config: ${error.message}`);
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
