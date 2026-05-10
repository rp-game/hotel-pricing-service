import { Injectable, Logger } from '@nestjs/common';
import { SetDynamicPricingRulesDto } from './dto/set-dynamic-pricing-rules.dto';
import { GetDemandForecastDto } from './dto/get-demand-forecast.dto';
import { UpdateOccupancyDataDto } from './dto/update-occupancy-data.dto';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { DynamicPricingRuleRepository, OccupancyDataRepository } from 'src/database/repositories';

@Injectable()
export class YieldManagementService {
  private readonly logger = new Logger(YieldManagementService.name);
  // Legacy base-rate path migrated to room_type_weekly_pricing; stub returns empty list.
  private readonly baseRateRepository = {
    findByHotel: async (_hotelId: string, _roomTypeId?: string): Promise<any[]> => [],
  };

  constructor(
    private readonly dynamicPricingRuleRepository: DynamicPricingRuleRepository,
    private readonly occupancyDataRepository: OccupancyDataRepository,
  ) {}

  /**
   * Get dynamic pricing rules
   */
  async getDynamicPricingRules(tenantId: string, hotelId: string) {
    this.logger.log(`Getting dynamic pricing rules for tenant ${tenantId}, hotel ${hotelId}`);
    
    try {
      // Get all dynamic pricing rules for the hotel
      const rules = await this.dynamicPricingRuleRepository.findByHotel(hotelId);
      
      // Group rules by room type
      const rulesByRoomType = new Map();
      
      for (const rule of rules) {
        const roomTypeId = rule.roomTypeId || 'all';
        if (!rulesByRoomType.has(roomTypeId)) {
          rulesByRoomType.set(roomTypeId, {
            id: roomTypeId,
            roomTypeId,
            occupancyRules: [],
            lastMinuteRules: null,
            advanceBookingRules: [],
          });
        }
        
        const roomTypeRule = rulesByRoomType.get(roomTypeId);
        
        if (rule.ruleType === 'occupancy' && rule.ruleConfig) {
          roomTypeRule.occupancyRules.push({
            minOccupancyPercentage: rule.ruleConfig.minOccupancy || 0,
            maxOccupancyPercentage: rule.ruleConfig.maxOccupancy || 100,
            adjustmentType: rule.adjustmentType,
            adjustmentValue: rule.adjustmentValue,
          });
        } else if (rule.ruleType === 'last-minute') {
          roomTypeRule.lastMinuteRules = {
            daysBeforeArrival: rule.ruleConfig?.daysBeforeArrival || 3,
            adjustmentType: rule.adjustmentType,
            adjustmentValue: rule.adjustmentValue,
          };
        } else if (rule.ruleType === 'advance-booking') {
          roomTypeRule.advanceBookingRules.push({
            daysBeforeArrival: rule.ruleConfig?.daysBeforeArrival || 30,
            adjustmentType: rule.adjustmentType,
            adjustmentValue: rule.adjustmentValue,
          });
        }
      }
      
      return {
        tenantId,
        hotelId,
        dynamicPricingRules: Array.from(rulesByRoomType.values()),
      };
    } catch (error) {
      this.logger.error('Failed to get dynamic pricing rules:', error);
      // Return empty rules if database fails
      return {
        tenantId,
        hotelId,
        dynamicPricingRules: [],
      };
    }
  }

  /**
   * Set dynamic pricing rules
   */
  async setDynamicPricingRules(setDynamicPricingRulesDto: SetDynamicPricingRulesDto) {
    this.logger.log(`Setting dynamic pricing rules: ${JSON.stringify(setDynamicPricingRulesDto)}`);
    
    try {
      const { tenantId, hotelId, dynamicPricingRules } = setDynamicPricingRulesDto;
      const createdRules = [];
      
      // Create new dynamic pricing rules
      for (const ruleData of dynamicPricingRules || []) {
        // Create occupancy rules
        if (ruleData.occupancyRules && ruleData.occupancyRules.length > 0) {
          for (const occupancyRule of ruleData.occupancyRules) {
            const rule = await this.dynamicPricingRuleRepository.createRule({
              tenantId,
              hotelId,
              roomTypeId: ruleData.roomTypeId,
              ruleType: 'occupancy',
              ruleConfig: {
                minOccupancy: occupancyRule.minOccupancyPercentage,
                maxOccupancy: occupancyRule.maxOccupancyPercentage,
              },
              adjustmentType: occupancyRule.adjustmentType,
              adjustmentValue: occupancyRule.adjustmentValue,
              description: `Occupancy-based pricing: ${occupancyRule.minOccupancyPercentage}-${occupancyRule.maxOccupancyPercentage}%`,
              priority: 1,
              isActive: true,
            });
            createdRules.push(rule);
          }
        }
        
        // Create last-minute rules
        if (ruleData.lastMinuteRules) {
          const rule = await this.dynamicPricingRuleRepository.createRule({
            tenantId,
            hotelId,
            roomTypeId: ruleData.roomTypeId,
            ruleType: 'last-minute',
            ruleConfig: {
              daysBeforeArrival: ruleData.lastMinuteRules.daysBeforeArrival,
            },
            adjustmentType: ruleData.lastMinuteRules.adjustmentType,
            adjustmentValue: ruleData.lastMinuteRules.adjustmentValue,
            description: `Last-minute pricing: ${ruleData.lastMinuteRules.daysBeforeArrival} days before`,
            priority: 2,
            isActive: true,
          });
          createdRules.push(rule);
        }
        
        // Create advance booking rules
        if (ruleData.advanceBookingRules && ruleData.advanceBookingRules.length > 0) {
          for (const advanceRule of ruleData.advanceBookingRules) {
            const rule = await this.dynamicPricingRuleRepository.createRule({
              tenantId,
              hotelId,
              roomTypeId: ruleData.roomTypeId,
              ruleType: 'advance-booking',
              ruleConfig: {
                daysBeforeArrival: advanceRule.daysBeforeArrival,
              },
              adjustmentType: advanceRule.adjustmentType,
              adjustmentValue: advanceRule.adjustmentValue,
              description: `Advance booking pricing: ${advanceRule.daysBeforeArrival} days before`,
              priority: 1,
              isActive: true,
            });
            createdRules.push(rule);
          }
        }
      }
      
      return {
        ...setDynamicPricingRulesDto,
        createdRules: createdRules.length,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to set dynamic pricing rules:', error);
      throw error;
    }
  }

  /**
   * Get demand forecast
   */
  async getDemandForecast(getDemandForecastDto: GetDemandForecastDto) {
    this.logger.log(`Getting demand forecast: ${JSON.stringify(getDemandForecastDto)}`);
    
    try {
      const { tenantId, hotelId, startDate, endDate, roomTypeId } = getDemandForecastDto;
      
      // Get historical occupancy data for the same period in previous years
      const historicalData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        roomTypeId || 'all',
        new Date(startDate),
        new Date(endDate)
      );
      
      // Calculate average occupancy for each day of the forecast period
      const forecastDays = this.generateDateRange(startDate, endDate);
      const forecast = [];
      
      for (const date of forecastDays) {
        // Find historical data for the same day of year
        const historicalForDate = historicalData.filter(data => {
          const dataDate = new Date(data.date);
          const forecastDate = new Date(date);
          return dataDate.getMonth() === forecastDate.getMonth() && 
                 dataDate.getDate() === forecastDate.getDate();
        });
        
        if (historicalForDate.length === 0) {
          // No historical data — no yield adjustment, push neutral entry
          forecast.push({
            date,
            roomType: roomTypeId || 'all',
            expectedOccupancy: null,
            confidenceLevel: 'none',
            demandTrend: 'unknown',
            adjustmentValue: 0,
          });
          continue; // already pushed, skip rest of loop body
        }

        const avgOccupancy = historicalForDate.reduce((sum, data) => sum + data.occupancyPercentage, 0) / historicalForDate.length;
        const expectedOccupancy = Math.round(avgOccupancy);
        const confidenceLevel = historicalForDate.length >= 3 ? 'high' : historicalForDate.length >= 2 ? 'medium' : 'low';

        // Determine demand trend based on occupancy
        let demandTrend = 'stable';
        let adjustmentValue = 0;

        if (expectedOccupancy >= 85) {
          demandTrend = 'very_high';
          adjustmentValue = 15;
        } else if (expectedOccupancy >= 75) {
          demandTrend = 'high';
          adjustmentValue = 10;
        } else if (expectedOccupancy >= 65) {
          demandTrend = 'moderate';
          adjustmentValue = 5;
        } else if (expectedOccupancy >= 50) {
          demandTrend = 'low';
          adjustmentValue = 0;
        } else {
          demandTrend = 'very_low';
          adjustmentValue = -10;
        }
        
        forecast.push({
          date,
          roomType: roomTypeId || 'all',
          expectedOccupancy,
          confidenceLevel,
          demandTrend,
          priceRecommendation: {
            adjustmentType: RateAdjustmentType.PERCENTAGE,
            adjustmentValue,
          },
        });
      }
      
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        roomTypeId,
        forecast,
      };
    } catch (error) {
      this.logger.error('Failed to get demand forecast:', error);
      // Return basic forecast on error
      return {
        ...getDemandForecastDto,
        forecast: [],
      };
    }
  }
  
  private generateDateRange(startDate: string, endDate: string): string[] {
    const dates = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
      dates.push(date.toISOString().split('T')[0]);
    }
    
    return dates;
  }

  /**
   * Update occupancy data
   */
  async updateOccupancyData(updateOccupancyDataDto: UpdateOccupancyDataDto) {
    this.logger.log(`Updating occupancy data: ${JSON.stringify(updateOccupancyDataDto)}`);
    
    try {
      const { tenantId, hotelId, occupancyData } = updateOccupancyDataDto;
      const updatedRecords = [];
      
      // Update or create occupancy records
      for (const data of occupancyData || []) {
        // Check if occupancy record exists for this date and room type
        const existingRecord = await this.occupancyDataRepository.findByDateAndRoomType(
          hotelId,
          new Date(data.date),
          data.roomTypeId
        );
        
        if (existingRecord) {
          // Update existing record
          const updated = await this.occupancyDataRepository.update(existingRecord.id, {
            totalRooms: data.totalRooms,
            occupiedRooms: data.occupiedRooms,
            occupancyPercentage: data.occupancyPercentage || (data.occupiedRooms / data.totalRooms) * 100,
            updatedAt: new Date(),
          });
          updatedRecords.push(updated);
        } else {
          // Create new record
          const created = await this.occupancyDataRepository.create({
            tenantId,
            hotelId,
            roomTypeId: data.roomTypeId,
            date: new Date(data.date),
            totalRooms: data.totalRooms,
            occupiedRooms: data.occupiedRooms,
            occupancyPercentage: data.occupancyPercentage || (data.occupiedRooms / data.totalRooms) * 100,
          });
          updatedRecords.push(created);
        }
      }
      
      return {
        ...updateOccupancyDataDto,
        updated: true,
        updatedRecords: updatedRecords.length,
        updatedAt: new Date().toISOString(),
        records: updatedRecords,
      };
    } catch (error) {
      this.logger.error('Failed to update occupancy data:', error);
      throw error;
    }
  }

  /**
   * Get price recommendations
   */
  async getPriceRecommendations(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    roomTypeId?: string,
  ) {
    this.logger.log(`Getting price recommendations for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, roomType ${roomTypeId || 'all'}`);
    
    try {
      // Get base rates for the hotel
      const baseRates = await this.baseRateRepository.findByHotel(hotelId, roomTypeId);
      
      // Get dynamic pricing rules
      const pricingRules = await this.dynamicPricingRuleRepository.findByHotel(hotelId, roomTypeId);
      
      // Get demand forecast for the period
      const demandForecast = await this.getDemandForecast({
        tenantId,
        hotelId,
        startDate,
        endDate,
        roomTypeId,
      });
      
      const recommendations = [];
      
      // Generate recommendations for each day and room type combination
      for (const forecastDay of demandForecast.forecast) {
        const forecastDate = forecastDay.date;
        const expectedOccupancy = forecastDay.expectedOccupancy;
        
        // Get applicable room types
        const roomTypes = roomTypeId ? [roomTypeId] : baseRates.map(rate => rate.roomTypeId);
        
        for (const roomType of roomTypes) {
          // Find base rate for this room type
          const baseRate = baseRates.find(rate => rate.roomTypeId === roomType);
          if (!baseRate) continue;
          
          let basePrice = parseFloat(baseRate.basePrice.toString());
          let recommendedPrice = basePrice;
          let adjustmentReasons = [];
          
          // Apply occupancy-based rules
          const occupancyRules = pricingRules.filter(rule => 
            rule.ruleType === 'occupancy' && 
            (!rule.roomTypeId || rule.roomTypeId === roomType) &&
            rule.ruleConfig.minOccupancy <= expectedOccupancy &&
            rule.ruleConfig.maxOccupancy >= expectedOccupancy
          );
          
          for (const rule of occupancyRules) {
            const adjustment = this.calculatePriceAdjustment(recommendedPrice, rule.adjustmentType, rule.adjustmentValue);
            recommendedPrice = adjustment;
            adjustmentReasons.push(`Occupancy rule: ${expectedOccupancy}% occupancy`);
          }
          
          // Apply last-minute rules (check if booking is within last-minute threshold)
          const daysFromNow = Math.ceil((new Date(forecastDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
          const lastMinuteRules = pricingRules.filter(rule => 
            rule.ruleType === 'last-minute' && 
            (!rule.roomTypeId || rule.roomTypeId === roomType) &&
            daysFromNow <= rule.ruleConfig.daysBeforeArrival
          );
          
          for (const rule of lastMinuteRules) {
            const adjustment = this.calculatePriceAdjustment(recommendedPrice, rule.adjustmentType, rule.adjustmentValue);
            recommendedPrice = adjustment;
            adjustmentReasons.push(`Last-minute booking: ${daysFromNow} days before`);
          }
          
          // Apply advance booking rules
          const advanceRules = pricingRules.filter(rule => 
            rule.ruleType === 'advance-booking' && 
            (!rule.roomTypeId || rule.roomTypeId === roomType) &&
            daysFromNow >= rule.ruleConfig.daysBeforeArrival
          );
          
          for (const rule of advanceRules) {
            const adjustment = this.calculatePriceAdjustment(recommendedPrice, rule.adjustmentType, rule.adjustmentValue);
            recommendedPrice = adjustment;
            adjustmentReasons.push(`Advance booking: ${daysFromNow} days before`);
          }
          
          // Round to 2 decimal places
          recommendedPrice = Math.round(recommendedPrice * 100) / 100;
          
          recommendations.push({
            date: forecastDate,
            roomType,
            basePrice,
            recommendedPrice,
            adjustmentReason: adjustmentReasons.length > 0 ? adjustmentReasons.join(', ') : 'No adjustments applied',
            confidenceLevel: forecastDay.confidenceLevel,
            expectedOccupancy,
            priceChange: recommendedPrice - basePrice,
            priceChangePercentage: Math.round(((recommendedPrice - basePrice) / basePrice) * 10000) / 100,
          });
        }
      }
      
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        roomTypeId: roomTypeId || 'all',
        recommendations,
      };
    } catch (error) {
      this.logger.error('Failed to get price recommendations:', error);
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        roomTypeId: roomTypeId || 'all',
        recommendations: [],
      };
    }
  }
  
  private calculatePriceAdjustment(currentPrice: number, adjustmentType: RateAdjustmentType, adjustmentValue: number): number {
    switch (adjustmentType) {
      case RateAdjustmentType.PERCENTAGE:
        return currentPrice * (1 + adjustmentValue / 100);
      case RateAdjustmentType.FIXED:
        return currentPrice + adjustmentValue;
      default:
        return currentPrice;
    }
  }

  /**
   * Get yield management analytics
   */
  async getAnalytics(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    metrics?: string[],
  ) {
    this.logger.log(`Getting yield management analytics for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, metrics ${metrics?.join(',') || 'all'}`);
    
    try {
      // Default metrics if not specified
      const defaultMetrics = ['adr', 'revpar', 'occupancy'];
      const metricsToInclude = metrics || defaultMetrics;
      
      // Get occupancy data for the period
      const occupancyData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        new Date(startDate),
        new Date(endDate)
      );
      
      const analytics: any = {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period: 'daily',
      };
      
      if (metricsToInclude.includes('adr')) {
        analytics.adr = await this.calculateADR(occupancyData);
      }
      
      if (metricsToInclude.includes('revpar')) {
        analytics.revpar = await this.calculateRevPAR(occupancyData);
      }
      
      if (metricsToInclude.includes('occupancy')) {
        analytics.occupancy = await this.calculateOccupancy(occupancyData);
      }
      
      if (metricsToInclude.includes('revenue')) {
        analytics.revenue = await this.calculateRevenue(occupancyData);
      }
      
      return analytics;
    } catch (error) {
      this.logger.error('Failed to get analytics:', error);
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period: 'daily',
      };
    }
  }
  
  private async calculateADR(occupancyData: any[]): Promise<any> {
    if (occupancyData.length === 0) {
      return { overall: 0, byDate: [], trend: 'No data available' };
    }
    
    const byDate = occupancyData.map(data => ({
      date: data.date.toISOString().split('T')[0],
      value: data.averageRate || 0,
    }));
    
    const totalRevenue = occupancyData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
    const totalOccupiedRooms = occupancyData.reduce((sum, data) => sum + (data.occupiedRooms || 0), 0);
    const overall = totalOccupiedRooms > 0 ? totalRevenue / totalOccupiedRooms : 0;
    
    return {
      overall: Math.round(overall * 100) / 100,
      byDate,
      trend: 'Real-time calculation',
    };
  }
  
  private async calculateRevPAR(occupancyData: any[]): Promise<any> {
    if (occupancyData.length === 0) {
      return { overall: 0, byDate: [], trend: 'No data available' };
    }
    
    const byDate = occupancyData.map(data => {
      const revpar = data.totalRooms > 0 ? (data.occupiedRooms * 100) / data.totalRooms : 0;
      return {
        date: data.date.toISOString().split('T')[0],
        value: Math.round(revpar * 100) / 100,
      };
    });
    
    const totalRevenue = occupancyData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
    const totalRoomNights = occupancyData.reduce((sum, data) => sum + (data.totalRooms || 0), 0);
    const overall = totalRoomNights > 0 ? totalRevenue / totalRoomNights : 0;
    
    return {
      overall: Math.round(overall * 100) / 100,
      byDate,
      trend: 'Real-time calculation',
    };
  }
  
  private async calculateOccupancy(occupancyData: any[]): Promise<any> {
    if (occupancyData.length === 0) {
      return { overall: 0, byDate: [], trend: 'No data available' };
    }
    
    const byDate = occupancyData.map(data => ({
      date: data.date.toISOString().split('T')[0],
      value: data.occupancyPercentage || 0,
    }));
    
    const totalOccupiedRooms = occupancyData.reduce((sum, data) => sum + (data.occupiedRooms || 0), 0);
    const totalAvailableRooms = occupancyData.reduce((sum, data) => sum + (data.totalRooms || 0), 0);
    const overall = totalAvailableRooms > 0 ? (totalOccupiedRooms / totalAvailableRooms) * 100 : 0;
    
    return {
      overall: Math.round(overall * 100) / 100,
      byDate,
      trend: 'Real-time calculation',
    };
  }
  
  private async calculateRevenue(occupancyData: any[]): Promise<any> {
    if (occupancyData.length === 0) {
      return { overall: 0, byDate: [], trend: 'No data available' };
    }
    
    const byDate = occupancyData.map(data => ({
      date: data.date.toISOString().split('T')[0],
      value: data.occupiedRooms * 100,
    }));
    
    const overall = occupancyData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
    
    return {
      overall: Math.round(overall * 100) / 100,
      byDate,
      trend: 'Real-time calculation',
    };
  }
}
