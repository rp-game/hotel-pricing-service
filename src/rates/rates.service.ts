import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { GetRatesDto } from './dto/get-rates.dto';
import { CalculateRateDto } from './dto/calculate-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { SyncRatesDto } from './dto/sync-rates.dto';
import { BaseRate } from '../database/entities/base-rate.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { DynamicPricingRule } from '../database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from '../database/entities/occupancy-data.entity';
import { Promotion } from '../database/entities/promotion.entity';
import { YieldManagementService } from '../yield-management/yield-management.service';
import { RateAdjustmentType } from '../common/enums/rate-adjustment-type.enum';

@Injectable()
export class RatesService {
  private readonly logger = new Logger(RatesService.name);

  constructor(
    @InjectRepository(BaseRate)
    private baseRateRepository: Repository<BaseRate>,
    @InjectRepository(SeasonalRate)
    private seasonalRateRepository: Repository<SeasonalRate>,
    @InjectRepository(DynamicPricingRule)
    private dynamicPricingRuleRepository: Repository<DynamicPricingRule>,
    @InjectRepository(OccupancyData)
    private occupancyDataRepository: Repository<OccupancyData>,
    @InjectRepository(Promotion)
    private promotionRepository: Repository<Promotion>,
    private yieldManagementService: YieldManagementService,
  ) {}

  /**
   * Get room rates based on criteria
   */
  async getRates(getRatesDto: GetRatesDto) {
    this.logger.log(`Getting rates with criteria: ${JSON.stringify(getRatesDto)}`);
    
    // TODO: Implement actual rate retrieval logic
    // This would typically involve:
    // 1. Querying the database for base rates
    // 2. Applying dynamic pricing rules
    // 3. Applying seasonal adjustments
    // 4. Applying channel-specific pricing

    // Mock response for now
    return {
      tenantId: getRatesDto.tenantId,
      hotelId: getRatesDto.hotelId,
      roomTypes: [
        {
          roomTypeId: '1',
          name: 'Standard',
          baseRate: 100,
          currentRate: 120,
          currency: 'USD',
          availableRooms: 5,
          rateDetails: {
            weekdayRate: 120,
            weekendRate: 150,
            extraPersonCharge: 20,
          },
        },
        {
          roomTypeId: '2',
          name: 'Deluxe',
          baseRate: 150,
          currentRate: 180,
          currency: 'USD',
          availableRooms: 3,
          rateDetails: {
            weekdayRate: 180,
            weekendRate: 220,
            extraPersonCharge: 30,
          },
        },
      ],
    };
  }

  /**
   * Calculate real-time rates based on input parameters
   */
  async calculateRate(calculateRateDto: CalculateRateDto) {
    this.logger.log(`Calculating rates with params: ${JSON.stringify(calculateRateDto)}`);
    
    const { tenantId, hotelId, roomTypeId, checkIn, checkOut, guests } = calculateRateDto;
    
    // 1. Get base rate for the room type and date range
    const baseRate = await this.getBaseRateForDateRange(
      tenantId, hotelId, roomTypeId, checkIn, checkOut
    );
    
    if (!baseRate) {
      throw new Error(`No base rate found for room type ${roomTypeId}`);
    }
    
    // 2. Calculate number of nights
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // 3. Get dynamic pricing adjustments
    const adjustments = await this.calculateDynamicAdjustments(
      tenantId, hotelId, roomTypeId, checkIn, checkOut, nights
    );
    
    // 4. Apply seasonal rate adjustments
    const seasonalAdjustment = await this.calculateSeasonalAdjustments(
      tenantId, hotelId, roomTypeId, checkIn, checkOut
    );
    
    // 5. Apply promotion discounts
    const promotionDiscount = await this.calculatePromotionDiscounts(
      tenantId, hotelId, roomTypeId, checkIn, checkOut, guests
    );
    
    // 6. Apply all adjustments to base rate
    let finalRate = baseRate;
    let breakdown = {
      baseAmount: baseRate,
      seasonalAdjustment: seasonalAdjustment,
      occupancyAdjustment: 0,
      lengthOfStayDiscount: 0,
      promotionDiscount: promotionDiscount,
      yieldAdjustment: 0,
      advanceBookingDiscount: 0,
      lastMinuteDiscount: 0,
      taxes: 0,
    };
    
    // Apply seasonal adjustment first
    finalRate += seasonalAdjustment;
    
    // Apply promotion discount
    finalRate += promotionDiscount; // Note: promotions are typically negative values
    
    // Apply occupancy-based adjustment
    if (adjustments.occupancyAdjustment !== 0) {
      const occupancyAmount = (baseRate * adjustments.occupancyAdjustment) / 100;
      finalRate += occupancyAmount;
      breakdown.occupancyAdjustment = occupancyAmount;
    }
    
    // Apply length of stay discount
    if (adjustments.lengthOfStayDiscount !== 0) {
      const losAmount = (baseRate * adjustments.lengthOfStayDiscount) / 100;
      finalRate += losAmount;
      breakdown.lengthOfStayDiscount = losAmount;
    }
    
    // Apply advance booking discount
    if (adjustments.advanceBookingDiscount !== 0) {
      const advanceAmount = (baseRate * adjustments.advanceBookingDiscount) / 100;
      finalRate += advanceAmount;
      breakdown.advanceBookingDiscount = advanceAmount;
    }
    
    // Apply last minute discount
    if (adjustments.lastMinuteDiscount !== 0) {
      const lastMinuteAmount = (baseRate * adjustments.lastMinuteDiscount) / 100;
      finalRate += lastMinuteAmount;
      breakdown.lastMinuteDiscount = lastMinuteAmount;
    }
    
    // Apply yield management adjustment
    if (adjustments.yieldAdjustment !== 0) {
      const yieldAmount = (baseRate * adjustments.yieldAdjustment) / 100;
      finalRate += yieldAmount;
      breakdown.yieldAdjustment = yieldAmount;
    }
    
    // Round to 2 decimal places
    finalRate = Math.round(finalRate * 100) / 100;
    
    return {
      tenantId,
      hotelId,
      roomTypeId,
      checkIn,
      checkOut,
      guests,
      nights,
      baseRate,
      calculatedRate: finalRate,
      currency: 'USD',
      breakdown,
      adjustmentDetails: adjustments.details,
    };
  }

  /**
   * Update room rates
   */
  async updateRate(updateRateDto: UpdateRateDto) {
    this.logger.log(`Updating rates: ${JSON.stringify(updateRateDto)}`);
    
    // TODO: Implement actual rate update logic
    // This would typically involve:
    // 1. Validating the update request
    // 2. Updating the base rates in the database
    // 3. Recalculating derived rates
    // 4. Triggering rate sync if needed

    // Mock response for now
    return {
      success: true,
      updatedRates: [
        {
          roomTypeId: updateRateDto.roomTypeId,
          baseRate: updateRateDto.baseRate,
          effectiveFrom: updateRateDto.effectiveFrom,
          effectiveTo: updateRateDto.effectiveTo,
        },
      ],
    };
  }

  /**
   * Synchronize rates with OTA channels
   */
  async syncRates(syncRatesDto: SyncRatesDto) {
    this.logger.log(`Syncing rates to channels: ${JSON.stringify(syncRatesDto)}`);
    
    // TODO: Implement actual rate sync logic
    // This would typically involve:
    // 1. Retrieving current rates
    // 2. Formatting for each channel's API
    // 3. Sending updates to channel manager or directly to OTAs
    // 4. Handling responses and errors

    // Mock response for now
    return {
      success: true,
      syncedChannels: syncRatesDto.channels || ['all'],
      syncTimestamp: new Date().toISOString(),
      details: {
        successCount: 3,
        failureCount: 0,
        errors: [],
      },
    };
  }

  /**
   * Get base rate for room type within date range with day-of-week pricing
   */
  private async getBaseRateForDateRange(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string
  ): Promise<number> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    
    const baseRateRecord = await this.baseRateRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        startDate: Between(new Date('1900-01-01'), checkOutDate),
        endDate: Between(checkInDate, new Date('2100-12-31')),
        isActive: true,
      },
      order: { createdAt: 'DESC' },
    });
    
    if (!baseRateRecord) {
      this.logger.warn(`No base rate found for room type ${roomTypeId}, using default`);
      return 100; // Default rate
    }
    
    // Calculate average rate based on day-of-week pricing
    let totalRate = 0;
    let nights = 0;
    
    const currentDate = new Date(checkInDate);
    while (currentDate < checkOutDate) {
      const dayOfWeek = currentDate.getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
      let dayRate = Number(baseRateRecord.basePrice);
      
      // Apply day-specific pricing if available
      switch (dayOfWeek) {
        case 0:
          dayRate = Number(baseRateRecord.sundayPrice) || dayRate;
          break;
        case 1:
          dayRate = Number(baseRateRecord.mondayPrice) || dayRate;
          break;
        case 2:
          dayRate = Number(baseRateRecord.tuesdayPrice) || dayRate;
          break;
        case 3:
          dayRate = Number(baseRateRecord.wednesdayPrice) || dayRate;
          break;
        case 4:
          dayRate = Number(baseRateRecord.thursdayPrice) || dayRate;
          break;
        case 5:
          dayRate = Number(baseRateRecord.fridayPrice) || dayRate;
          break;
        case 6:
          dayRate = Number(baseRateRecord.saturdayPrice) || dayRate;
          break;
      }
      
      totalRate += dayRate;
      nights++;
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return nights > 0 ? totalRate / nights : Number(baseRateRecord.basePrice);
  }

  /**
   * Calculate dynamic pricing adjustments
   */
  private async calculateDynamicAdjustments(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    nights: number
  ) {
    let occupancyAdjustment = 0;
    let lengthOfStayDiscount = 0;
    let advanceBookingDiscount = 0;
    let lastMinuteDiscount = 0;
    let yieldAdjustment = 0;
    
    const details: string[] = [];
    
    // Get dynamic pricing rules
    const rules = await this.dynamicPricingRuleRepository.find({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        isActive: true,
      },
      order: { priority: 'ASC' },
    });
    
    // Get current occupancy data for check-in date
    const checkInDate = new Date(checkIn);
    const occupancyData = await this.occupancyDataRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date: checkInDate,
      },
    });
    
    const currentOccupancy = occupancyData ? Number(occupancyData.occupancyPercentage) : 50; // Default 50%
    
    // Calculate days until check-in
    const today = new Date();
    const daysUntilCheckIn = Math.ceil((checkInDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    // Apply dynamic pricing rules
    for (const rule of rules) {
      switch (rule.ruleType) {
        case 'occupancy':
          const occupancyRule = rule.ruleConfig;
          if (currentOccupancy >= occupancyRule.minOccupancy && 
              currentOccupancy <= occupancyRule.maxOccupancy) {
            occupancyAdjustment += Number(rule.adjustmentValue);
            details.push(`Occupancy adjustment: ${rule.adjustmentValue}% (current occupancy: ${currentOccupancy}%)`);
          }
          break;
          
        case 'advance-booking':
          const advanceRule = rule.ruleConfig;
          if (daysUntilCheckIn >= advanceRule.daysBeforeArrival) {
            advanceBookingDiscount += Number(rule.adjustmentValue);
            details.push(`Advance booking discount: ${rule.adjustmentValue}% (${daysUntilCheckIn} days in advance)`);
          }
          break;
          
        case 'last-minute':
          const lastMinuteRule = rule.ruleConfig;
          if (daysUntilCheckIn <= lastMinuteRule.daysBeforeArrival) {
            lastMinuteDiscount += Number(rule.adjustmentValue);
            details.push(`Last minute discount: ${rule.adjustmentValue}% (${daysUntilCheckIn} days to arrival)`);
          }
          break;
      }
    }
    
    // Apply length of stay discount
    if (nights >= 7) {
      lengthOfStayDiscount = -10; // 10% discount for weekly stays
      details.push(`Length of stay discount: -10% (${nights} nights)`);
    } else if (nights >= 3) {
      lengthOfStayDiscount = -5; // 5% discount for 3+ nights
      details.push(`Length of stay discount: -5% (${nights} nights)`);
    }
    
    return {
      occupancyAdjustment,
      lengthOfStayDiscount,
      advanceBookingDiscount,
      lastMinuteDiscount,
      yieldAdjustment,
      details,
    };
  }

  /**
   * Calculate seasonal rate adjustments
   */
  private async calculateSeasonalAdjustments(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string
  ): Promise<number> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    
    // Find applicable seasonal rates
    const seasonalRates = await this.seasonalRateRepository.find({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        isActive: true,
        startDate: Between(new Date('1900-01-01'), checkOutDate),
        endDate: Between(checkInDate, new Date('2100-12-31')),
      },
      order: { adjustmentValue: 'DESC' }, // Apply highest adjustment first
    });
    
    if (!seasonalRates.length) {
      return 0;
    }
    
    // Apply the first (highest) seasonal adjustment found
    const seasonalRate = seasonalRates[0];
    const adjustmentValue = Number(seasonalRate.adjustmentValue);
    
    if (seasonalRate.adjustmentType === RateAdjustmentType.PERCENTAGE) {
      // For percentage, we'll apply to base rate during final calculation
      return adjustmentValue; // Return percentage for now
    } else {
      // For fixed amount
      return adjustmentValue;
    }
  }

  /**
   * Calculate promotion discounts
   */
  private async calculatePromotionDiscounts(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    guests: number
  ): Promise<number> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Find applicable promotions
    const promotions = await this.promotionRepository.find({
      where: {
        tenantId,
        hotelId,
        isActive: true,
        startDate: Between(new Date('1900-01-01'), checkOutDate),
        endDate: Between(checkInDate, new Date('2100-12-31')),
      },
      order: { discountValue: 'DESC' }, // Apply highest discount first
    });
    
    let totalDiscount = 0;
    
    for (const promotion of promotions) {
      // Check if promotion conditions are met
      const conditions = promotion.conditions || {};
      
      // Check minimum nights requirement
      if (conditions.minNights && nights < conditions.minNights) {
        continue;
      }
      
      // Check minimum guests requirement
      if (conditions.minGuests && guests < conditions.minGuests) {
        continue;
      }
      
      // Check room type eligibility
      if (conditions.roomTypes && !conditions.roomTypes.includes(roomTypeId)) {
        continue;
      }
      
      // Apply discount (typically negative value)
      const discountValue = Number(promotion.discountValue);
      if (promotion.discountType === RateAdjustmentType.PERCENTAGE) {
        // For percentage discounts, return negative percentage
        totalDiscount += -Math.abs(discountValue);
      } else {
        // For fixed amount discounts
        totalDiscount += -Math.abs(discountValue);
      }
      
      // Only apply the first matching promotion for now
      break;
    }
    
    return totalDiscount;
  }

  /**
   * Calculate dynamic pricing based on real-time occupancy and demand
   */
  async calculateDynamicRate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    guests: number = 1
  ): Promise<{
    baseRate: number;
    dynamicRate: number;
    adjustments: {
      seasonal: number;
      occupancy: number;
      demand: number;
      promotion: number;
      lengthOfStay: number;
    };
    confidence: 'low' | 'medium' | 'high';
  }> {
    const baseRate = await this.getBaseRateForDateRange(tenantId, hotelId, roomTypeId, checkIn, checkOut);
    
    // Get current occupancy for the date range
    const checkInDate = new Date(checkIn);
    const occupancyData = await this.occupancyDataRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date: checkInDate,
      },
    });
    
    const currentOccupancy = occupancyData ? Number(occupancyData.occupancyPercentage) : 50;
    
    // Calculate all adjustments
    const seasonalAdjustment = await this.calculateSeasonalAdjustments(tenantId, hotelId, roomTypeId, checkIn, checkOut);
    const promotionDiscount = await this.calculatePromotionDiscounts(tenantId, hotelId, roomTypeId, checkIn, checkOut, guests);
    const dynamicAdjustments = await this.calculateDynamicAdjustments(tenantId, hotelId, roomTypeId, checkIn, checkOut, 
      Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)));
    
    // Calculate occupancy-based pricing
    let occupancyAdjustment = 0;
    if (currentOccupancy > 80) {
      occupancyAdjustment = baseRate * 0.2; // 20% increase for high occupancy
    } else if (currentOccupancy > 60) {
      occupancyAdjustment = baseRate * 0.1; // 10% increase for medium-high occupancy
    } else if (currentOccupancy < 30) {
      occupancyAdjustment = baseRate * -0.1; // 10% decrease for low occupancy
    }
    
    // Calculate demand-based adjustment (simplified)
    const demandAdjustment = dynamicAdjustments.yieldAdjustment;
    
    // Apply all adjustments
    let finalRate = baseRate;
    finalRate += seasonalAdjustment;
    finalRate += occupancyAdjustment;
    finalRate += demandAdjustment;
    finalRate += promotionDiscount;
    finalRate += dynamicAdjustments.lengthOfStayDiscount;
    
    // Ensure minimum rate
    finalRate = Math.max(finalRate, baseRate * 0.5); // Never go below 50% of base rate
    
    // Calculate confidence based on data availability
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (occupancyData && dynamicAdjustments.details.length > 2) {
      confidence = 'high';
    } else if (!occupancyData) {
      confidence = 'low';
    }
    
    return {
      baseRate,
      dynamicRate: Math.round(finalRate * 100) / 100,
      adjustments: {
        seasonal: seasonalAdjustment,
        occupancy: occupancyAdjustment,
        demand: demandAdjustment,
        promotion: promotionDiscount,
        lengthOfStay: dynamicAdjustments.lengthOfStayDiscount,
      },
      confidence,
    };
  }
}
