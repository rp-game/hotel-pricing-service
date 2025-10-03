import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { RatePlanService } from './rate-plan.service';
import { CreateRatePlanDto } from './dto/create-rate-plan.dto';
import { UpdateRatePlanDto } from './dto/update-rate-plan.dto';
import { CreateChannelMappingDto } from './dto/create-channel-mapping.dto';

@Controller()
export class RatePlansNatsController {
  private readonly logger = new Logger(RatePlansNatsController.name);

  constructor(private readonly ratePlanService: RatePlanService) {}

  @MessagePattern('pricing.rate-plan.create')
  async handleCreate(data: CreateRatePlanDto) {
    try {
      this.logger.log(`NATS: Creating rate plan: ${data.name}`);
      const ratePlan = await this.ratePlanService.create(data);
      return {
        success: true,
        data: ratePlan,
      };
    } catch (error) {
      this.logger.error(`NATS: Error creating rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.update')
  async handleUpdate(data: { id: string; dto: UpdateRatePlanDto }) {
    try {
      this.logger.log(`NATS: Updating rate plan: ${data.id}`);
      const ratePlan = await this.ratePlanService.update(data.id, data.dto);
      return {
        success: true,
        data: ratePlan,
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.get')
  async handleGet(data: { id: string }) {
    try {
      this.logger.log(`NATS: Getting rate plan: ${data.id}`);
      const ratePlan = await this.ratePlanService.getRatePlanWithParent(data.id);
      return {
        success: true,
        data: ratePlan,
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.list')
  async handleList(data: { tenantId: string; hotelId: string }) {
    try {
      this.logger.log(`NATS: Listing rate plans for hotel: ${data.hotelId}`);
      const ratePlans = await this.ratePlanService.findByHotel(data.tenantId, data.hotelId);
      return {
        success: true,
        data: ratePlans,
      };
    } catch (error) {
      this.logger.error(`NATS: Error listing rate plans: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.calculate-price')
  async handleCalculatePrice(data: { ratePlanId: string; basePrice: number }) {
    try {
      this.logger.log(`NATS: Calculating price for rate plan: ${data.ratePlanId}`);
      const price = await this.ratePlanService.calculateFinalPrice(data.ratePlanId, data.basePrice);
      return {
        success: true,
        data: price,
      };
    } catch (error) {
      this.logger.error(`NATS: Error calculating price: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.get-channel-mappings')
  async handleGetChannelMappings(data: { ratePlanId: string }) {
    try {
      this.logger.log(`NATS: Getting channel mappings for rate plan: ${data.ratePlanId}`);
      const mappings = await this.ratePlanService.getChannelMappings(data.ratePlanId);
      return {
        success: true,
        data: mappings,
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting channel mappings: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.add-channel-mapping')
  async handleAddChannelMapping(data: { ratePlanId: string; dto: CreateChannelMappingDto }) {
    try {
      this.logger.log(`NATS: Adding channel mapping to rate plan: ${data.ratePlanId}`);
      const mapping = await this.ratePlanService.addChannelMapping(data.ratePlanId, data.dto);
      return {
        success: true,
        data: mapping,
      };
    } catch (error) {
      this.logger.error(`NATS: Error adding channel mapping: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.remove-channel-mapping')
  async handleRemoveChannelMapping(data: { mappingId: string }) {
    try {
      this.logger.log(`NATS: Removing channel mapping: ${data.mappingId}`);
      await this.ratePlanService.removeChannelMapping(data.mappingId);
      return {
        success: true,
        data: { message: 'Channel mapping removed successfully' },
      };
    } catch (error) {
      this.logger.error(`NATS: Error removing channel mapping: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.find-by-channel')
  async handleFindByChannel(data: {
    tenantId: string;
    hotelId: string;
    channelProvider: string;
    channelName: string;
  }) {
    try {
      this.logger.log(`NATS: Finding rate plans by channel: ${data.channelProvider}/${data.channelName}`);
      const ratePlans = await this.ratePlanService.findRatePlansByChannel(
        data.tenantId,
        data.hotelId,
        data.channelProvider,
        data.channelName,
      );
      return {
        success: true,
        data: ratePlans,
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding rate plans by channel: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @MessagePattern('pricing.rate-plan.delete')
  async handleDelete(data: { id: string }) {
    try {
      this.logger.log(`NATS: Deleting rate plan: ${data.id}`);
      await this.ratePlanService.delete(data.id);
      return {
        success: true,
        data: { message: 'Rate plan deleted successfully' },
      };
    } catch (error) {
      this.logger.error(`NATS: Error deleting rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
