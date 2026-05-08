import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RatePlanService } from './rate-plan.service';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { RatePlanMapper } from './mappers/rate-plan.mapper';
import { mapChannelMappingToResponse, mapChannelMappingsToResponses } from '../common/contract-type-converters';
import {
  DerivationTypeEnum,
  CreateRatePlanRequest,
  CreateRatePlanNatsResponse,
  UpdateRatePlanDto,
  UpdateRatePlanRequest,
  UpdateRatePlanNatsResponse,
  GetRatePlanRequest,
  GetRatePlanNatsResponse,
  ListRatePlansRequest,
  ListRatePlansNatsResponse,
  CalculateRatePlanPriceRequest,
  CalculateRatePlanPriceNatsResponse,
  GetChannelMappingsRequest,
  GetChannelMappingsNatsResponse,
  AddChannelMappingRequest,
  AddChannelMappingNatsResponse,
  CreateChannelMappingDto,
  RemoveChannelMappingRequest,
  RemoveChannelMappingNatsResponse,
  FindRatePlansByChannelRequest,
  FindRatePlansByChannelNatsResponse,
  DeleteRatePlanRequest,
  DeleteRatePlanNatsResponse,
  GetRatePlanHistoryRequest,
  GetRatePlanHistoryNatsResponse,
} from '@hotel/contracts/pricing';

@Controller()
export class RatePlansNatsController {
  private readonly logger = new Logger(RatePlansNatsController.name);

  constructor(
    private readonly ratePlanService: RatePlanService,
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
  ) {}

  @MessagePattern('pricing.rate-plan.create')
  async handleCreate(@Payload() data: CreateRatePlanRequest): Promise<CreateRatePlanNatsResponse> {
    try {
      this.logger.log(`NATS: Creating rate plan: ${data.name}`);
      const { performedBy, performedByName } = data as any;
      const ratePlan = await this.ratePlanService.create(data, performedBy, performedByName);
      const contractData = RatePlanMapper.toContractType(ratePlan);
      return {
        success: true,
        data: contractData,
      };
    } catch (error) {
      this.logger.error(`NATS: Error creating rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to create rate plan: ${error.message}`,
          vi: `Không thể tạo kế hoạch giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.update')
  async handleUpdate(@Payload() data: UpdateRatePlanRequest): Promise<UpdateRatePlanNatsResponse> {
    try {
      this.logger.log(`NATS: Updating rate plan: ${data.id}`);
      const { performedBy, performedByName } = data as any;
      const ratePlan = await this.ratePlanService.update(data.id, data.dto, performedBy, performedByName);
      return {
        success: true,
        data: {
          data: RatePlanMapper.toContractType(ratePlan),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error updating rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to update rate plan: ${error.message}`,
          vi: `Không thể cập nhật kế hoạch giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.get')
  async handleGet(@Payload() data: GetRatePlanRequest): Promise<GetRatePlanNatsResponse> {
    try {
      this.logger.log(`NATS: Getting rate plan: ${data.id}`);
      const ratePlan = await this.ratePlanService.getRatePlanWithParent(data.id);
      return {
        success: true,
        data: {
          data: RatePlanMapper.toContractType(ratePlan),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to get rate plan: ${error.message}`,
          vi: `Không thể lấy kế hoạch giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.list')
  async handleList(@Payload() data: ListRatePlansRequest): Promise<ListRatePlansNatsResponse> {
    try {
      this.logger.log(`NATS: Listing rate plans for hotel: ${data.hotelId}`);
      const ratePlans = await this.ratePlanService.findByHotel(data.tenantId, data.hotelId, {
        accountId: data.accountId,
        includeAllCorporate: data.includeAllCorporate,
        checkInDate: data.checkInDate,
        checkOutDate: data.checkOutDate,
        accountType: data.accountType,
        allotmentRatePlanIds: data.allotmentRatePlanIds,
      });
      return {
        success: true,
        data: {
          data: RatePlanMapper.toContractTypes(ratePlans),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error listing rate plans: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to list rate plans: ${error.message}`,
          vi: `Không thể liệt kê kế hoạch giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.calculate-price')
  async handleCalculatePrice(@Payload() data: CalculateRatePlanPriceRequest): Promise<CalculateRatePlanPriceNatsResponse> {
    try {
      this.logger.log(`NATS: Calculating price for rate plan: ${data.ratePlanId}`);
      const ratePlan = await this.ratePlanService.getRatePlanWithParent(data.ratePlanId);
      const calculatedPrice = await this.ratePlanService.calculateFinalPrice(data.ratePlanId, data.basePrice);
      return {
        success: true,
        data: {
          ratePlanId: data.ratePlanId,
          basePrice: data.basePrice,
          calculatedPrice: calculatedPrice,
          derivationType: ratePlan.derivationType as DerivationTypeEnum,
          derivationValue: ratePlan.derivationValue ?? undefined,
          currency: 'USD', // Default currency, should be from hotel settings
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error calculating price: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to calculate price: ${error.message}`,
          vi: `Không thể tính giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.get-channel-mappings')
  async handleGetChannelMappings(@Payload() data: GetChannelMappingsRequest): Promise<GetChannelMappingsNatsResponse> {
    try {
      this.logger.log(`NATS: Getting channel mappings for rate plan: ${data.ratePlanId}`);
      // Look up rate plan to get hotelId, then get hotel-level mappings
      const ratePlan = await this.ratePlanService.findById(data.ratePlanId);
      const mappings = await this.ratePlanService.getChannelMappings(ratePlan.hotelId);
      return {
        success: true,
        data: {
          data: mapChannelMappingsToResponses(mappings),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error getting channel mappings: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to get channel mappings: ${error.message}`,
          vi: `Không thể lấy ánh xạ kênh: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.add-channel-mapping')
  async handleAddChannelMapping(@Payload() data: AddChannelMappingRequest): Promise<AddChannelMappingNatsResponse> {
    try {
      this.logger.log(`NATS: Adding channel mapping to rate plan: ${data.ratePlanId}`);
      const mapping = await this.ratePlanService.addChannelMapping(data.ratePlanId, data.dto);
      return {
        success: true,
        data: {
          data: mapChannelMappingToResponse(mapping),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error adding channel mapping: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to add channel mapping: ${error.message}`,
          vi: `Không thể thêm ánh xạ kênh: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.remove-channel-mapping')
  async handleRemoveChannelMapping(@Payload() data: RemoveChannelMappingRequest): Promise<RemoveChannelMappingNatsResponse> {
    try {
      this.logger.log(`NATS: Removing channel mapping: ${data.mappingId}`);
      await this.ratePlanService.removeChannelMapping(data.mappingId);
      return {
        success: true,
        data: {
          message: 'Channel mapping removed successfully'
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error removing channel mapping: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to remove channel mapping: ${error.message}`,
          vi: `Không thể xóa ánh xạ kênh: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.find-by-channel')
  async handleFindByChannel(@Payload() data: FindRatePlansByChannelRequest): Promise<FindRatePlansByChannelNatsResponse> {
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
        data: {
          data: RatePlanMapper.toContractTypes(ratePlans),
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error finding rate plans by channel: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to find rate plans by channel: ${error.message}`,
          vi: `Không thể tìm kế hoạch giá theo kênh: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.deactivate-by-corporate')
  async handleDeactivateByCorporate(@Payload() data: { corporateAccountId: string }) {
    try {
      this.logger.log(`NATS: Deactivating rate plans for corporate account: ${data.corporateAccountId}`);
      const result = await this.ratePlanRepository
        .createQueryBuilder()
        .update()
        .set({ isActive: false })
        .where(':accountId = ANY(account_ids)', { accountId: data.corporateAccountId })
        .andWhere('is_active = true')
        .execute();
      const deactivatedCount = result.affected || 0;
      this.logger.log(`Deactivated ${deactivatedCount} rate plans for corporate account ${data.corporateAccountId}`);
      return NatsResponseHelper.success({ deactivatedCount });
    } catch (error) {
      this.logger.error(`NATS: Error deactivating rate plans by corporate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể vô hiệu hóa kế hoạch giá: ${error.message}`,
        `Failed to deactivate rate plans: ${error.message}`,
      );
    }
  }

  @MessagePattern('pricing.rate-plan.delete')
  async handleDelete(@Payload() data: DeleteRatePlanRequest): Promise<DeleteRatePlanNatsResponse> {
    try {
      this.logger.log(`NATS: Deleting rate plan: ${data.id}`);
      const { performedBy, performedByName } = data as any;
      await this.ratePlanService.delete(data.id, performedBy, performedByName);
      return {
        success: true,
        data: {
          message: 'Rate plan deleted successfully'
        },
      };
    } catch (error) {
      this.logger.error(`NATS: Error deleting rate plan: ${error.message}`, error.stack);
      return {
        success: false,
        message: {
          en: `Failed to delete rate plan: ${error.message}`,
          vi: `Không thể xóa kế hoạch giá: ${error.message}`
        },
      };
    }
  }

  @MessagePattern('pricing.rate-plan.history')
  async getRatePlanHistory(
    @Payload() data: GetRatePlanHistoryRequest,
  ): Promise<GetRatePlanHistoryNatsResponse> {
    try {
      const result = await this.ratePlanService.getRatePlanHistory(data);
      return { success: true, data: result };
    } catch (error) {
      this.logger.error(`NATS: Error getting rate plan history: ${error.message}`, error.stack);
      return {
        success: false,
        message: { en: `Failed to get rate plan history: ${error.message}`, vi: `Không thể lấy lịch sử rate plan: ${error.message}` },
      };
    }
  }
}
