import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RoomMovePricingService } from './room-move-pricing.service';
import { NatsResponse, NatsResponseHelper } from '../common/nats-response.helper';
import {
  CalculateMovePricingRequest,
  CalculateMovePricingNatsResponse,
  QuickPricingEstimateRequest,
  QuickPricingEstimateNatsResponse,
  ValidateMovePricingRequest,
  ValidateMovePricingNatsResponse,
  CalculateCompensationRequest,
  CalculateCompensationNatsResponse,
  GetMovePricingHistoryRequest,
  GetMovePricingHistoryNatsResponse
} from '@hotel/contracts/pricing';

@Controller()
export class RoomMovePricingController {
  private readonly logger = new Logger(RoomMovePricingController.name);

  constructor(
    private readonly roomMovePricingService: RoomMovePricingService,
  ) {}

  /**
   * Calculate detailed pricing for room move
   */
  @MessagePattern('room-move.pricing.calculate')
  async calculateMovePricing(@Payload() payload: CalculateMovePricingRequest): Promise<CalculateMovePricingNatsResponse> {
    this.logger.log(`NATS calculateMovePricing: Booking ${payload.bookingId}, From ${payload.currentRoomTypeId} to ${payload.targetRoomTypeId}`);

    try {
      if (!payload.bookingId || !payload.currentRoomTypeId || !payload.targetRoomTypeId || !payload.tenantId) {
        return NatsResponseHelper.error(
          'ID đặt phòng, ID phòng hiện tại, ID phòng đích và ID tenant là bắt buộc',
          'Booking ID, current room type ID, target room type ID and tenant ID are required'
        );
      }

      const result = await this.roomMovePricingService.calculateMovePricing(payload);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS Failed to calculate room move pricing: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tính giá di chuyển phòng: ${error.message}`,
        `Failed to calculate room move pricing: ${error.message}`
      );
    }
  }

  /**
   * Get quick pricing estimate for room move
   */
  @MessagePattern('room-move.pricing.quick-estimate')
  async getQuickPricingEstimate(@Payload() payload: QuickPricingEstimateRequest): Promise<QuickPricingEstimateNatsResponse> {
    this.logger.log(`NATS getQuickPricingEstimate: From ${payload.currentRoomTypeId} to ${payload.targetRoomTypeId}`);

    try {
      if (!payload.currentRoomTypeId || !payload.targetRoomTypeId || !payload.tenantId || !payload.hotelId) {
        return NatsResponseHelper.error(
          'ID phòng hiện tại, ID phòng đích, ID tenant và ID khách sạn là bắt buộc',
          'Current room type ID, target room type ID, tenant ID and hotel ID are required'
        );
      }

      const result = await this.roomMovePricingService.getQuickPricingEstimate(payload);
      // Transform to match QuickPricingEstimate contract
      const response = {
        currentRoomRate: result.currentRoomRate,
        targetRoomRate: result.targetRoomRate,
        priceDifference: result.perNightDifference,
        isUpgrade: result.isUpgrade,
        estimatedAdditionalCharge: result.isUpgrade ? result.totalDifference : 0,
        estimatedRefund: result.isDowngrade ? Math.abs(result.totalDifference) : 0,
      };
      return NatsResponseHelper.success(response);
    } catch (error) {
      this.logger.error(`NATS Failed to get quick pricing estimate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể ước tính giá nhanh: ${error.message}`,
        `Failed to get quick pricing estimate: ${error.message}`
      );
    }
  }

  /**
   * Validate pricing for room move approval
   */
  @MessagePattern('room-move.pricing.validate')
  async validateMovePricing(@Payload() payload: ValidateMovePricingRequest): Promise<ValidateMovePricingNatsResponse> {
    this.logger.log(`NATS validateMovePricing: Move ${payload.moveRequestId}, Expected ${payload.expectedAmount}`);

    try {
      if (!payload.moveRequestId || !payload.tenantId || !payload.hotelId) {
        return NatsResponseHelper.error(
          'ID yêu cầu di chuyển, ID tenant và ID khách sạn là bắt buộc',
          'Move request ID, tenant ID and hotel ID are required'
        );
      }

      const result = await this.roomMovePricingService.validateMovePricing(payload);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS Failed to validate room move pricing: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể xác thực giá di chuyển phòng: ${error.message}`,
        `Failed to validate room move pricing: ${error.message}`
      );
    }
  }

  /**
   * Calculate compensation amounts for upgrades/downgrades
   */
  @MessagePattern('room-move.pricing.compensation')
  async calculateCompensation(@Payload() payload: CalculateCompensationRequest): Promise<CalculateCompensationNatsResponse> {
    this.logger.log(`NATS calculateCompensation: Move ${payload.moveRequestId}, Type ${payload.moveType}`);

    try {
      if (!payload.moveRequestId || !payload.tenantId || !payload.hotelId || !payload.moveType) {
        return NatsResponseHelper.error(
          'ID yêu cầu di chuyển, ID tenant, ID khách sạn và loại di chuyển là bắt buộc',
          'Move request ID, tenant ID, hotel ID and move type are required'
        );
      }

      const result = await this.roomMovePricingService.calculateCompensation(payload);
      // Transform to match CompensationCalculation contract
      const response = {
        moveType: payload.moveType,
        compensationType: payload.compensationType || 'none',
        amount: result.compensationAmount,
        currency: 'VND',
        breakdown: {
          baseAmount: result.compensationAmount,
          adjustments: [],
        },
        recommendations: {
          suggestedCompensationType: payload.compensationType || 'none',
          reasoning: result.compensationDescription,
        },
      };
      return NatsResponseHelper.success(response);
    } catch (error) {
      this.logger.error(`NATS Failed to calculate compensation: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tính bù trừ: ${error.message}`,
        `Failed to calculate compensation: ${error.message}`
      );
    }
  }

  /**
   * Get pricing history for room moves
   */
  @MessagePattern('room-move.pricing.history')
  async getMovePricingHistory(@Payload() payload: GetMovePricingHistoryRequest): Promise<GetMovePricingHistoryNatsResponse> {
    this.logger.log(`NATS getMovePricingHistory: Tenant ${payload.tenantId}, Hotel ${payload.hotelId}`);

    try {
      if (!payload.tenantId || !payload.hotelId) {
        return NatsResponseHelper.error(
          'ID tenant và ID khách sạn là bắt buộc',
          'Tenant ID and hotel ID are required'
        );
      }

      const result = await this.roomMovePricingService.getMovePricingHistory(payload);
      // Transform to match GetMovePricingHistoryResponse contract
      const response = {
        data: (result.history || []).map((entry: any) => ({
          id: entry.id,
          moveRequestId: entry.metadata?.moveRequestId || '',
          bookingId: entry.metadata?.bookingId || '',
          tenantId: entry.tenantId,
          hotelId: entry.hotelId,
          currentRoomTypeId: entry.metadata?.currentRoomTypeId || '',
          targetRoomTypeId: entry.roomTypeId,
          priceDifference: entry.priceDifference,
          moveType: entry.metadata?.moveType || 'lateral',
          createdAt: entry.createdAt,
          appliedAt: entry.metadata?.appliedAt,
        })),
        total: result.total,
        page: payload.page || 1,
        limit: payload.limit || 50,
      };
      return NatsResponseHelper.success(response);
    } catch (error) {
      this.logger.error(`NATS Failed to get pricing history: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể lấy lịch sử giá: ${error.message}`,
        `Failed to get pricing history: ${error.message}`
      );
    }
  }
}