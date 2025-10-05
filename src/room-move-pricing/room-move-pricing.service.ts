import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RatesService } from '../rates/rates.service';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { PriceHistory } from '../database/entities/price-history.entity';
import { MovePricingResult } from './interfaces/room-move-pricing.interface';

@Injectable()
export class RoomMovePricingService {
  private readonly logger = new Logger(RoomMovePricingService.name);

  constructor(
    private readonly ratesService: RatesService,
    @InjectRepository(RatePlanPricing)
    private baseRateRepository: Repository<RatePlanPricing>,
    @InjectRepository(PriceHistory)
    private priceHistoryRepository: Repository<PriceHistory>,
  ) {}

  /**
   * Calculate detailed pricing for room move
   */
  async calculateMovePricing(data: any): Promise<MovePricingResult> {
    this.logger.log(`Calculating detailed room move pricing`, {
      currentRoomTypeId: data.currentRoomTypeId,
      targetRoomTypeId: data.targetRoomTypeId,
      nights: data.nights
    });

    try {
      // Get current room pricing
      const currentRoomPricing = await this.ratesService.calculateRate({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.currentRoomTypeId,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        guests: data.guests || 1,
      });

      // Get target room pricing
      const targetRoomPricing = await this.ratesService.calculateRate({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.targetRoomTypeId,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        guests: data.guests || 1,
      });

      // Calculate differences
      const perNightDifference = targetRoomPricing.calculatedRate - currentRoomPricing.calculatedRate;
      const totalPriceDifference = perNightDifference * data.nights;
      
      const isUpgrade = perNightDifference > 0;
      const isDowngrade = perNightDifference < 0;
      
      // Calculate charges and refunds
      let additionalCharges = 0;
      let refundAmount = 0;
      let requiresPayment = false;

      if (isUpgrade) {
        additionalCharges = Math.abs(totalPriceDifference);
        requiresPayment = additionalCharges > 0;
      } else if (isDowngrade) {
        refundAmount = Math.abs(totalPriceDifference);
      }

      // Generate recommendations
      const recommendations = this.generatePricingRecommendations({
        isUpgrade,
        isDowngrade,
        priceDifference: totalPriceDifference,
        reason: data.reason,
        priority: data.priority
      });

      // Store pricing calculation for audit
      await this.storePricingCalculation({
        moveRequestId: data.moveRequestId,
        bookingId: data.bookingId,
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        currentRoomTypeId: data.currentRoomTypeId,
        targetRoomTypeId: data.targetRoomTypeId,
        priceDifference: totalPriceDifference,
        calculatedAt: new Date()
      });

      return {
        moveRequestId: data.moveRequestId,
        currentRoomPricing,
        targetRoomPricing,
        priceDifference: perNightDifference,
        totalPriceDifference,
        isUpgrade,
        isDowngrade,
        requiresPayment,
        refundAmount,
        additionalCharges,
        breakdown: {
          currentRoomTotal: currentRoomPricing.calculatedRate * data.nights,
          targetRoomTotal: targetRoomPricing.calculatedRate * data.nights,
          rateDifference: perNightDifference,
          perNightDifference,
          adjustments: {
            currentRoom: currentRoomPricing.breakdown,
            targetRoom: targetRoomPricing.breakdown
          }
        },
        recommendations
      };

    } catch (error) {
      this.logger.error(`Failed to calculate room move pricing: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get quick pricing estimate
   */
  async getQuickPricingEstimate(data: any) {
    this.logger.log(`Getting quick pricing estimate`);

    try {
      // Use simplified base rate calculation for quick estimate
      const currentBaseRate = await this.getBaseRateForRoomType(
        data.tenantId, 
        data.hotelId, 
        data.currentRoomTypeId
      );

      const targetBaseRate = await this.getBaseRateForRoomType(
        data.tenantId, 
        data.hotelId, 
        data.targetRoomTypeId
      );

      if (!currentBaseRate || !targetBaseRate) {
        throw new Error('Base rates not found for room types');
      }

      const perNightDifference = targetBaseRate.basePrice - currentBaseRate.basePrice;
      const totalDifference = perNightDifference * data.nights;

      return {
        currentRoomRate: currentBaseRate.basePrice,
        targetRoomRate: targetBaseRate.basePrice,
        perNightDifference,
        totalDifference,
        nights: data.nights,
        isUpgrade: perNightDifference > 0,
        isDowngrade: perNightDifference < 0,
        currency: 'USD',
        estimateOnly: true,
        message: 'This is a quick estimate. Actual pricing may vary based on seasonal rates, promotions, and availability.'
      };

    } catch (error) {
      this.logger.error(`Failed to get quick pricing estimate: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Validate pricing for room move approval
   */
  async validateMovePricing(data: any) {
    this.logger.log(`Validating room move pricing`);

    try {
      // Re-calculate pricing to ensure it's still valid
      const currentPricing = await this.calculateMovePricing(data);
      
      // Check for significant price changes since original calculation
      const priceChangeThreshold = 10; // 10% threshold
      const originalTotal = data.originalPriceDifference || 0;
      const currentTotal = currentPricing.totalPriceDifference;
      
      const percentageChange = Math.abs((currentTotal - originalTotal) / originalTotal * 100);
      const hasSignificantChange = percentageChange > priceChangeThreshold;

      return {
        isValid: !hasSignificantChange,
        currentPricing,
        originalPriceDifference: originalTotal,
        currentPriceDifference: currentTotal,
        percentageChange,
        hasSignificantChange,
        requiresReapproval: hasSignificantChange,
        validatedAt: new Date(),
        message: hasSignificantChange 
          ? `Pricing has changed by ${percentageChange.toFixed(2)}%. Re-approval may be required.`
          : 'Pricing validation successful.'
      };

    } catch (error) {
      this.logger.error(`Failed to validate room move pricing: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Calculate compensation amounts
   */
  async calculateCompensation(data: any) {
    this.logger.log(`Calculating compensation for room move`);

    try {
      const movePricing = await this.calculateMovePricing(data);
      
      let compensationType = 'NONE';
      let compensationAmount = 0;
      let compensationDescription = '';

      // Determine compensation based on move reason and pricing impact
      if (data.reason === 'MAINTENANCE_ISSUE' || data.reason === 'ROOM_DEFECT') {
        // Hotel fault - provide compensation even for upgrades
        if (movePricing.isUpgrade) {
          compensationType = 'WAIVE_UPGRADE_FEE';
          compensationDescription = 'Upgrade fee waived due to room issue';
        } else if (movePricing.isDowngrade) {
          compensationType = 'REFUND_PLUS_CREDIT';
          compensationAmount = movePricing.refundAmount + (movePricing.refundAmount * 0.2); // 20% additional credit
          compensationDescription = 'Full refund plus 20% service credit for inconvenience';
        } else {
          compensationType = 'SERVICE_CREDIT';
          compensationAmount = movePricing.currentRoomPricing.calculatedRate * 0.15; // 15% of room rate
          compensationDescription = '15% service credit for inconvenience';
        }
      } else if (data.reason === 'GUEST_COMPLAINT') {
        // Guest satisfaction issue
        if (movePricing.isDowngrade) {
          compensationType = 'FULL_REFUND';
          compensationAmount = movePricing.refundAmount;
          compensationDescription = 'Full rate difference refund';
        } else {
          compensationType = 'WAIVE_UPGRADE_FEE';
          compensationDescription = 'Complimentary upgrade for improved satisfaction';
        }
      } else if (data.reason === 'UPGRADE_OPPORTUNITY') {
        // Voluntary upgrade
        compensationType = 'STANDARD_CHARGE';
        compensationAmount = movePricing.additionalCharges;
        compensationDescription = 'Standard upgrade pricing applies';
      }

      return {
        moveRequestId: data.moveRequestId,
        compensationType,
        compensationAmount,
        compensationDescription,
        originalPriceDifference: movePricing.totalPriceDifference,
        finalChargeToGuest: Math.max(0, movePricing.additionalCharges - compensationAmount),
        refundToGuest: compensationType.includes('REFUND') ? compensationAmount : movePricing.refundAmount,
        breakdown: movePricing.breakdown,
        calculatedAt: new Date()
      };

    } catch (error) {
      this.logger.error(`Failed to calculate compensation: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get pricing history for room moves
   */
  async getMovePricingHistory(data: any) {
    this.logger.log(`Getting room move pricing history`);

    try {
      const whereConditions: any = {
        tenantId: data.tenantId,
        eventType: 'ROOM_MOVE_PRICING'
      };

      if (data.hotelId) {
        whereConditions.hotelId = data.hotelId;
      }

      if (data.fromDate && data.toDate) {
        whereConditions.createdAt = {
          $gte: new Date(data.fromDate),
          $lte: new Date(data.toDate)
        };
      }

      const pricingHistory = await this.priceHistoryRepository.find({
        where: whereConditions,
        order: { createdAt: 'DESC' },
        take: data.limit || 50
      });

      // Calculate statistics
      const stats = this.calculatePricingStats(pricingHistory);

      return {
        history: pricingHistory,
        stats,
        total: pricingHistory.length
      };

    } catch (error) {
      this.logger.error(`Failed to get pricing history: ${error.message}`, error.stack);
      throw error;
    }
  }

  // ========== PRIVATE HELPER METHODS ==========

  private async getBaseRateForRoomType(tenantId: string, hotelId: string, roomTypeId: string) {
    return await this.baseRateRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        isActive: true
      },
      order: { createdAt: 'DESC' }
    });
  }

  private generatePricingRecommendations(params: any) {
    const { isUpgrade, isDowngrade, priceDifference, reason, priority } = params;
    
    let requiresGuestApproval = false;
    let shouldChargeGuest = false;
    let shouldOfferCompensation = false;
    let recommendedAction = '';

    // Determine guest approval requirements
    if (isUpgrade && Math.abs(priceDifference) > 50) {
      requiresGuestApproval = true;
      shouldChargeGuest = true;
      recommendedAction = 'Obtain guest approval for upgrade charges';
    } else if (isDowngrade) {
      requiresGuestApproval = false;
      shouldOfferCompensation = true;
      recommendedAction = 'Process refund and consider service recovery';
    }

    // Adjust recommendations based on move reason
    if (reason === 'MAINTENANCE_ISSUE' || reason === 'ROOM_DEFECT') {
      shouldChargeGuest = false;
      shouldOfferCompensation = true;
      recommendedAction = 'Waive all charges and provide compensation for inconvenience';
    } else if (reason === 'EMERGENCY') {
      requiresGuestApproval = false;
      recommendedAction = 'Execute move immediately, address billing post-move';
    }

    return {
      requiresGuestApproval,
      shouldChargeGuest,
      shouldOfferCompensation,
      recommendedAction
    };
  }

  private async storePricingCalculation(data: any) {
    try {
      const priceHistory = this.priceHistoryRepository.create({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.targetRoomTypeId,
        eventType: 'ROOM_MOVE_PRICING',
        oldPrice: 0, // Current room rate
        newPrice: 0, // Target room rate  
        priceDifference: data.priceDifference,
        reason: `Room move from ${data.currentRoomTypeId} to ${data.targetRoomTypeId}`,
        metadata: {
          moveRequestId: data.moveRequestId,
          bookingId: data.bookingId,
          currentRoomTypeId: data.currentRoomTypeId,
          targetRoomTypeId: data.targetRoomTypeId
        },
        createdAt: data.calculatedAt
      });

      await this.priceHistoryRepository.save(priceHistory);
      this.logger.log(`Stored pricing calculation for move ${data.moveRequestId}`);
    } catch (error) {
      this.logger.error(`Failed to store pricing calculation: ${error.message}`, error.stack);
      // Don't throw error as this is for audit purposes only
    }
  }

  private calculatePricingStats(history: any[]) {
    if (history.length === 0) {
      return {
        totalMoves: 0,
        averagePriceDifference: 0,
        upgradeCount: 0,
        downgradeCount: 0,
        totalRevenue: 0
      };
    }

    const upgrades = history.filter(h => h.priceDifference > 0);
    const downgrades = history.filter(h => h.priceDifference < 0);
    const totalRevenue = history.reduce((sum, h) => sum + (h.priceDifference > 0 ? h.priceDifference : 0), 0);
    const averagePriceDifference = history.reduce((sum, h) => sum + h.priceDifference, 0) / history.length;

    return {
      totalMoves: history.length,
      averagePriceDifference: Math.round(averagePriceDifference * 100) / 100,
      upgradeCount: upgrades.length,
      downgradeCount: downgrades.length,
      totalRevenue: Math.round(totalRevenue * 100) / 100
    };
  }
}