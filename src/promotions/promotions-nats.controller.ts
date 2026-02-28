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
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';

@Controller()
export class PromotionsNatsController {
  private readonly logger = new Logger(PromotionsNatsController.name);

  constructor(private readonly promotionsService: PromotionsService) {}

  @MessagePattern('pricing.promotions.get')
  async handleGetPromotions(@Payload() data: GetPromotionsRequest): Promise<GetPromotionsNatsResponse> {
    this.logger.log(`NATS handleGetPromotions: ${JSON.stringify(data)}`);

    const page = data.page || 1;
    const limit = data.limit || 10;

    try {
      const result = await this.promotionsService.getPromotionsPaginated({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.roomTypeId,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        promoCode: data.promoCode,
        status: data.status,
        page,
        limit
      });

      const totalPages = Math.ceil(result.total / limit);

      this.logger.log(`NATS handleGetPromotions result: ${JSON.stringify(result)}`);
      return NatsResponseHelper.success({
        ...result,
        totalPages
      });
    } catch (error) {
      this.logger.error(`NATS handleGetPromotions error: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Unable to get promotions: ${error.message}`,
        `Failed to get promotions: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.promotions.findOne')
  async handleGetPromotionById(@Payload() data: { id: string; tenantId: string }): Promise<GetPromotionByIdNatsResponse> {
    this.logger.log(`NATS handleGetPromotionById: ${data.id}`);
    try {
      const promotion = await this.promotionsService.getPromotionById(data.id);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleGetPromotionById error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.create')
  async handleCreatePromotion(@Payload() data: CreatePromotionRequest): Promise<CreatePromotionNatsResponse> {
    this.logger.log(`NATS handleCreatePromotion: ${JSON.stringify(data)}`);
    try {
      const promotion = await this.promotionsService.createPromotion(data);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleCreatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.update')
  async handleUpdatePromotion(@Payload() data: UpdatePromotionRequest & { id: string }): Promise<UpdatePromotionNatsResponse> {
    this.logger.log(`NATS handleUpdatePromotion: ${data.id}`);
    try {
      const { id, tenantId, ...dto } = data;
      const promotion = await this.promotionsService.updatePromotion(id, dto);
      return NatsResponseHelper.success(promotion);
    } catch (error) {
      this.logger.error(`NATS handleUpdatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.delete')
  async handleDeletePromotion(@Payload() data: DeletePromotionRequest): Promise<DeletePromotionNatsResponse> {
    this.logger.log(`NATS handleDeletePromotion: ${data.id}`);
    try {
      await this.promotionsService.deactivatePromotion(data.id);
      return NatsResponseHelper.success({ success: true, id: data.id });
    } catch (error) {
      this.logger.error(`NATS handleDeletePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.promotions.validate')
  async handleValidatePromotion(@Payload() data: ValidatePromotionRequest): Promise<ValidatePromotionNatsResponse> {
    this.logger.log(`NATS handleValidatePromotion: code=${data.promotionCode}`);
    try {
      const result = await this.promotionsService.validatePromotion(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS handleValidatePromotion error: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
