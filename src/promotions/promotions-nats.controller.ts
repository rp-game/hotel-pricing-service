import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PromotionsService } from './promotions.service';
import { GetPromotionsRequest, GetPromotionsNatsResponse } from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';

@Controller()
export class PromotionsNatsController {
  private readonly logger = new Logger(PromotionsNatsController.name);

  constructor(private readonly promotionsService: PromotionsService) {}

  @MessagePattern('pricing.promotions.get')
  async handleGetPromotions(@Payload() data: GetPromotionsRequest): Promise<GetPromotionsNatsResponse> {
    this.logger.log(`NATS handleGetPromotions: ${JSON.stringify(data)}`);

    // Extract pagination parameters with defaults
    const page = data.page || 1;
    const limit = data.limit || 10;

    try {
      // Call the service method with pagination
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

      // Calculate totalPages from total and limit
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
}