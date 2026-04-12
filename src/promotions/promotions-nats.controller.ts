import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PromotionsService } from './promotions.service';
import {
  GetPromotionsRequest,
  GetPromotionsNatsResponse,
  GetPromotionByIdNatsResponse,
  CreatePromotionRequest,
  CreatePromotionNatsResponse,
  UpdatePromotionRequest,
  UpdatePromotionNatsResponse,
  DeletePromotionRequest,
  DeletePromotionNatsResponse,
  ValidatePromotionRequest,
  ValidatePromotionNatsResponse,
  UsePromotionNatsRequest,
  UnusePromotionNatsRequest,
  GetPromotionUsageNatsRequest,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';

@Controller()
export class PromotionsNatsController {
  private readonly logger = new Logger(PromotionsNatsController.name);

  constructor(private readonly promotionsService: PromotionsService) {}

  @MessagePattern('pricing.promotions.get')
  async handleGetPromotions(@Payload() data: GetPromotionsRequest): Promise<GetPromotionsNatsResponse> {
    this.logger.log(`NATS handleGetPromotions: tenant=${data.tenantId} hotel=${data.hotelId} chain=${data.chainId}`);
    try {
      const result = await this.promotionsService.getPromotionsPaginated({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        chainId: data.chainId,
        roomTypeId: data.roomTypeId,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        promoCode: data.promoCode,
        status: data.status,
        isActive: data.isActive,
        discountType: data.discountType,
        search: data.search,
        page: data.page || 1,
        limit: data.limit || 10,
      });
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleGetPromotions error: ${error.message}`, error.stack);
      return NatsResponseHelper.error(`Không thể lấy danh sách khuyến mãi: ${error.message}`, `Unable to get promotions: ${error.message}`);
    }
  }

  @MessagePattern('pricing.promotions.findOne')
  async handleGetPromotionById(
    @Payload() data: { id: string; tenantId: string; hotelId?: string },
  ): Promise<GetPromotionByIdNatsResponse> {
    this.logger.log(`NATS handleGetPromotionById: ${data.id} tenant=${data.tenantId}`);
    try {
      const promotion = await this.promotionsService.getPromotionById(data.id, data.tenantId, data.hotelId);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleGetPromotionById error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.create')
  async handleCreatePromotion(@Payload() data: CreatePromotionRequest): Promise<CreatePromotionNatsResponse> {
    this.logger.log(`NATS handleCreatePromotion: scope=${data.promotionScope} tenant=${data.tenantId}`);
    try {
      const promotion = await this.promotionsService.createPromotion(data);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleCreatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.update')
  async handleUpdatePromotion(@Payload() data: UpdatePromotionRequest): Promise<UpdatePromotionNatsResponse> {
    this.logger.log(`NATS handleUpdatePromotion: ${data.id} tenant=${data.tenantId}`);
    try {
      const { id, tenantId, hotelId, ...dto } = data;
      const promotion = await this.promotionsService.updatePromotion(id, tenantId, hotelId ?? null, dto);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleUpdatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.delete')
  async handleDeletePromotion(@Payload() data: DeletePromotionRequest): Promise<DeletePromotionNatsResponse> {
    this.logger.log(`NATS handleDeletePromotion: ${data.id} tenant=${data.tenantId}`);
    try {
      await this.promotionsService.deactivatePromotion(data.id, data.tenantId, data.hotelId ?? null, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({ success: true, id: data.id });
    } catch (error) {
      this.logger.error(`NATS handleDeletePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.validate')
  async handleValidatePromotion(@Payload() data: ValidatePromotionRequest): Promise<ValidatePromotionNatsResponse> {
    this.logger.log(`NATS handleValidatePromotion: code=${data.promotionCode} tenant=${data.tenantId} chain=${data.chainId}`);
    try {
      const result = await this.promotionsService.validatePromotion(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleValidatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.use')
  async handleUsePromotion(@Payload() data: UsePromotionNatsRequest): Promise<any> {
    this.logger.log(`NATS handleUsePromotion: promotion=${data.promotionId} booking=${data.bookingId}`);
    try {
      const result = await this.promotionsService.usePromotion(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleUsePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.unuse')
  async handleUnusePromotion(@Payload() data: UnusePromotionNatsRequest): Promise<any> {
    this.logger.log(`NATS handleUnusePromotion: promotion=${data.promotionId} booking=${data.bookingId}`);
    try {
      const result = await this.promotionsService.unusePromotion(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleUnusePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.usage')
  async handleGetPromotionUsage(@Payload() data: GetPromotionUsageNatsRequest): Promise<any> {
    this.logger.log(`NATS handleGetPromotionUsage: promotion=${data.promotionId}`);
    try {
      const result = await this.promotionsService.getPromotionUsage(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleGetPromotionUsage error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.analytics')
  async handleGetPromotionAnalytics(@Payload() data: any): Promise<any> {
    this.logger.log(`NATS handleGetPromotionAnalytics: tenant=${data.tenantId}`);
    try {
      const result = await this.promotionsService.getPromotionAnalytics(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleGetPromotionAnalytics error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
