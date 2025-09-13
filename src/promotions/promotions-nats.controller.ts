import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { PromotionsService } from './promotions.service';

@Controller()
export class PromotionsNatsController {
  private readonly logger = new Logger(PromotionsNatsController.name);

  constructor(private readonly promotionsService: PromotionsService) {}

  @MessagePattern('pricing.promotions.get')
  async handleGetPromotions(data: any) {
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
      
      this.logger.log(`NATS handleGetPromotions result: ${JSON.stringify(result)}`);
      return {
        success: true,
        data: result
      };
    } catch (error) {
      this.logger.error(`NATS handleGetPromotions error: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
        data: null
      };
    }
  }
}