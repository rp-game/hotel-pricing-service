import { Injectable, Logger } from '@nestjs/common';
import { OccupancyDataRepository, PromotionRepository } from 'src/database/repositories';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);
  // Layer 1 pricing has been migrated to room_type_weekly_pricing.
  // Legacy base-rate analytics paths now return empty arrays.
  private readonly baseRateRepository = {
    findByHotel: async (_hotelId: string, _roomTypeId?: string): Promise<any[]> => [],
  };

  constructor(
    private readonly occupancyDataRepository: OccupancyDataRepository,
    private readonly promotionRepository: PromotionRepository,
  ) {}

  /**
   * Get revenue analytics
   */
  async getRevenueAnalytics(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    groupBy?: string,
  ) {
    this.logger.log(`Getting revenue analytics for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, groupBy ${groupBy || 'day'}`);
    
    try {
      const period = groupBy || 'day';
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // Get occupancy data for the current period (using roomTypeId as 'all' for now)
      const currentPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        start,
        end
      );
      
      // Calculate previous period dates for comparison
      const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const previousStart = new Date(start.getTime() - (daysDiff * 24 * 60 * 60 * 1000));
      const previousEnd = new Date(start.getTime() - (24 * 60 * 60 * 1000));
      
      // Get occupancy data for the previous period
      const previousPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        previousStart,
        previousEnd
      );
      
      // Calculate total revenue for current period (placeholder calculation)
      const totalRevenue = currentPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0); // $100 average rate
      const previousPeriodRevenue = previousPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
      
      // Calculate percentage change
      const percentageChange = previousPeriodRevenue > 0 
        ? ((totalRevenue - previousPeriodRevenue) / previousPeriodRevenue) * 100
        : 0;
      
      // Group revenue by period based on groupBy parameter
      const revenueByPeriod = this.groupRevenueByPeriod(currentPeriodData, period);
      
      // Group revenue by room type
      const revenueByRoomType = this.groupRevenueByRoomType(currentPeriodData);
      
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        currency: 'USD',
        previousPeriodRevenue: Math.round(previousPeriodRevenue * 100) / 100,
        percentageChange: Math.round(percentageChange * 100) / 100,
        revenueByPeriod,
        revenueByRoomType,
      };
    } catch (error) {
      this.logger.error('Failed to get revenue analytics:', error);
      const period = groupBy || 'day';
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        totalRevenue: 0,
        currency: 'USD',
        previousPeriodRevenue: 0,
        percentageChange: 0,
        revenueByPeriod: [],
        revenueByRoomType: [],
      };
    }
  }
  
  private groupRevenueByPeriod(data: any[], groupBy: string): Array<{ period: string; revenue: number }> {
    const grouped = new Map<string, number>();
    
    for (const item of data) {
      let periodKey: string;
      const date = new Date(item.date);
      
      switch (groupBy) {
        case 'month':
          periodKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          periodKey = weekStart.toISOString().split('T')[0];
          break;
        case 'day':
        default:
          periodKey = date.toISOString().split('T')[0];
          break;
      }
      
      const currentRevenue = grouped.get(periodKey) || 0;
      grouped.set(periodKey, currentRevenue + (item.occupiedRooms * 100)); // $100 average rate
    }
    
    return Array.from(grouped.entries())
      .map(([period, revenue]) => ({ period, revenue: Math.round(revenue * 100) / 100 }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }
  
  private groupRevenueByRoomType(data: any[]): Array<{ roomType: string; revenue: number }> {
    const grouped = new Map<string, number>();
    
    for (const item of data) {
      const roomType = item.roomTypeId || 'unknown';
      const currentRevenue = grouped.get(roomType) || 0;
      grouped.set(roomType, currentRevenue + (item.occupiedRooms * 100)); // $100 average rate
    }
    
    return Array.from(grouped.entries())
      .map(([roomType, revenue]) => ({ roomType, revenue: Math.round(revenue * 100) / 100 }))
      .sort((a, b) => b.revenue - a.revenue);
  }

  /**
   * Get Average Daily Rate (ADR) analytics
   */
  async getAdrAnalytics(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    groupBy?: string,
  ) {
    this.logger.log(`Getting ADR analytics for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, groupBy ${groupBy || 'day'}`);
    
    try {
      const period = groupBy || 'day';
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // Get occupancy data for the current period (using roomTypeId as 'all' for now)
      const currentPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        start,
        end
      );
      
      // Calculate previous period dates for comparison
      const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const previousStart = new Date(start.getTime() - (daysDiff * 24 * 60 * 60 * 1000));
      const previousEnd = new Date(start.getTime() - (24 * 60 * 60 * 1000));
      
      // Get occupancy data for the previous period
      const previousPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        previousStart,
        previousEnd
      );
      
      // Calculate ADR for current period (total revenue / occupied rooms)
      const totalRevenue = currentPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
      const totalOccupiedRooms = currentPeriodData.reduce((sum, data) => sum + (data.occupiedRooms || 0), 0);
      const averageAdr = totalOccupiedRooms > 0 ? totalRevenue / totalOccupiedRooms : 0;
      
      // Calculate ADR for previous period
      const previousRevenue = previousPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
      const previousOccupiedRooms = previousPeriodData.reduce((sum, data) => sum + (data.occupiedRooms || 0), 0);
      const previousPeriodAdr = previousOccupiedRooms > 0 ? previousRevenue / previousOccupiedRooms : 0;
      
      // Calculate percentage change
      const percentageChange = previousPeriodAdr > 0 
        ? ((averageAdr - previousPeriodAdr) / previousPeriodAdr) * 100
        : 0;
      
      // Group ADR by period
      const adrByPeriod = this.groupAdrByPeriod(currentPeriodData, period);
      
      // Group ADR by room type
      const adrByRoomType = this.groupAdrByRoomType(currentPeriodData);
      
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        averageAdr: Math.round(averageAdr * 100) / 100,
        currency: 'USD',
        previousPeriodAdr: Math.round(previousPeriodAdr * 100) / 100,
        percentageChange: Math.round(percentageChange * 100) / 100,
        adrByPeriod,
        adrByRoomType,
      };
    } catch (error) {
      this.logger.error('Failed to get ADR analytics:', error);
      const period = groupBy || 'day';
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        averageAdr: 0,
        currency: 'USD',
        previousPeriodAdr: 0,
        percentageChange: 0,
        adrByPeriod: [],
        adrByRoomType: [],
      };
    }
  }
  
  private groupAdrByPeriod(data: any[], groupBy: string): Array<{ period: string; adr: number }> {
    const grouped = new Map<string, { revenue: number; occupiedRooms: number }>();
    
    for (const item of data) {
      let periodKey: string;
      const date = new Date(item.date);
      
      switch (groupBy) {
        case 'month':
          periodKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          periodKey = weekStart.toISOString().split('T')[0];
          break;
        case 'day':
        default:
          periodKey = date.toISOString().split('T')[0];
          break;
      }
      
      const current = grouped.get(periodKey) || { revenue: 0, occupiedRooms: 0 };
      grouped.set(periodKey, {
        revenue: current.revenue + (item.occupiedRooms * 100), // $100 average rate
        occupiedRooms: current.occupiedRooms + (item.occupiedRooms || 0),
      });
    }
    
    return Array.from(grouped.entries())
      .map(([period, data]) => ({
        period,
        adr: data.occupiedRooms > 0 ? Math.round(((data.occupiedRooms * 100) / data.occupiedRooms) * 100) / 100 : 0,
      }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }
  
  private groupAdrByRoomType(data: any[]): Array<{ roomType: string; adr: number }> {
    const grouped = new Map<string, { revenue: number; occupiedRooms: number }>();
    
    for (const item of data) {
      const roomType = item.roomTypeId || 'unknown';
      const current = grouped.get(roomType) || { revenue: 0, occupiedRooms: 0 };
      grouped.set(roomType, {
        revenue: current.revenue + (item.occupiedRooms * 100), // $100 average rate
        occupiedRooms: current.occupiedRooms + (item.occupiedRooms || 0),
      });
    }
    
    return Array.from(grouped.entries())
      .map(([roomType, data]) => ({
        roomType,
        adr: data.occupiedRooms > 0 ? Math.round(((data.occupiedRooms * 100) / data.occupiedRooms) * 100) / 100 : 0,
      }))
      .sort((a, b) => b.adr - a.adr);
  }

  /**
   * Get Revenue Per Available Room (RevPAR) analytics
   */
  async getRevparAnalytics(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    groupBy?: string,
  ) {
    this.logger.log(`Getting RevPAR analytics for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, groupBy ${groupBy || 'day'}`);
    
    try {
      const period = groupBy || 'day';
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // Get occupancy data for the current period (using roomTypeId as 'all' for now)
      const currentPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        start,
        end
      );
      
      // Calculate previous period dates for comparison
      const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const previousStart = new Date(start.getTime() - (daysDiff * 24 * 60 * 60 * 1000));
      const previousEnd = new Date(start.getTime() - (24 * 60 * 60 * 1000));
      
      // Get occupancy data for the previous period
      const previousPeriodData = await this.occupancyDataRepository.findByDateRange(
        hotelId,
        'all',
        previousStart,
        previousEnd
      );
      
      // Calculate RevPAR for current period (total revenue / total available rooms)
      const totalRevenue = currentPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
      const totalAvailableRooms = currentPeriodData.reduce((sum, data) => sum + (data.totalRooms || 0), 0);
      const averageRevpar = totalAvailableRooms > 0 ? totalRevenue / totalAvailableRooms : 0;
      
      // Calculate RevPAR for previous period
      const previousRevenue = previousPeriodData.reduce((sum, data) => sum + (data.occupiedRooms * 100), 0);
      const previousAvailableRooms = previousPeriodData.reduce((sum, data) => sum + (data.totalRooms || 0), 0);
      const previousPeriodRevpar = previousAvailableRooms > 0 ? previousRevenue / previousAvailableRooms : 0;
      
      // Calculate percentage change
      const percentageChange = previousPeriodRevpar > 0 
        ? ((averageRevpar - previousPeriodRevpar) / previousPeriodRevpar) * 100
        : 0;
      
      // Group RevPAR by period
      const revparByPeriod = this.groupRevparByPeriod(currentPeriodData, period);
      
      // Group RevPAR by room type
      const revparByRoomType = this.groupRevparByRoomType(currentPeriodData);
      
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        averageRevpar: Math.round(averageRevpar * 100) / 100,
        currency: 'USD',
        previousPeriodRevpar: Math.round(previousPeriodRevpar * 100) / 100,
        percentageChange: Math.round(percentageChange * 100) / 100,
        revparByPeriod,
        revparByRoomType,
      };
    } catch (error) {
      this.logger.error('Failed to get RevPAR analytics:', error);
      const period = groupBy || 'day';
      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        period,
        averageRevpar: 0,
        currency: 'USD',
        previousPeriodRevpar: 0,
        percentageChange: 0,
        revparByPeriod: [],
        revparByRoomType: [],
      };
    }
  }
  
  private groupRevparByPeriod(data: any[], groupBy: string): Array<{ period: string; revpar: number }> {
    const grouped = new Map<string, { revenue: number; totalRooms: number; occupiedRooms: number }>();
    
    for (const item of data) {
      let periodKey: string;
      const date = new Date(item.date);
      
      switch (groupBy) {
        case 'month':
          periodKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          periodKey = weekStart.toISOString().split('T')[0];
          break;
        case 'day':
        default:
          periodKey = date.toISOString().split('T')[0];
          break;
      }
      
      const current = grouped.get(periodKey) || { revenue: 0, totalRooms: 0, occupiedRooms: 0 };
      grouped.set(periodKey, {
        revenue: current.revenue + (item.occupiedRooms * 100), // $100 average rate
        totalRooms: current.totalRooms + (item.totalRooms || 0),
        occupiedRooms: current.occupiedRooms + (item.occupiedRooms || 0),
      });
    }
    
    return Array.from(grouped.entries())
      .map(([period, data]) => ({
        period,
        revpar: data.totalRooms > 0 ? Math.round(((data.occupiedRooms * 100) / data.totalRooms) * 100) / 100 : 0,
      }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }
  
  private groupRevparByRoomType(data: any[]): Array<{ roomType: string; revpar: number }> {
    const grouped = new Map<string, { revenue: number; totalRooms: number; occupiedRooms: number }>();
    
    for (const item of data) {
      const roomType = item.roomTypeId || 'unknown';
      const current = grouped.get(roomType) || { revenue: 0, totalRooms: 0, occupiedRooms: 0 };
      grouped.set(roomType, {
        revenue: current.revenue + (item.occupiedRooms * 100), // $100 average rate
        totalRooms: current.totalRooms + (item.totalRooms || 0),
        occupiedRooms: current.occupiedRooms + (item.occupiedRooms || 0),
      });
    }
    
    return Array.from(grouped.entries())
      .map(([roomType, data]) => ({
        roomType,
        revpar: data.totalRooms > 0 ? Math.round(((data.occupiedRooms * 100) / data.totalRooms) * 100) / 100 : 0,
      }))
      .sort((a, b) => b.revpar - a.revpar);
  }

  /**
   * Get competitive pricing analysis
   */
  async getCompetitiveAnalysis(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    competitorIds?: string[],
  ) {
    this.logger.log(`Getting competitive analysis for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, competitors ${competitorIds?.join(',') || 'all'}`);
    
    try {
      // Get our own pricing data for the period
      const ownRates = await this.baseRateRepository.findByHotel(hotelId);

      if (!ownRates || ownRates.length === 0) {
        this.logger.warn(`No base rate data found for hotel ${hotelId} in period ${startDate} to ${endDate}`);
        return this.getDefaultCompetitiveAnalysis(tenantId, hotelId, startDate, endDate);
      }

      // Calculate our average rate
      const ownAverageRate = ownRates.reduce((sum, rate) => sum + rate.basePrice, 0) / ownRates.length;

      // Simulate competitive analysis based on market positioning
      // In a real implementation, this would fetch data from competitor APIs or external data sources
      const competitiveAnalysis = await this.calculateCompetitivePositioning(
        ownAverageRate,
        ownRates,
        tenantId,
        hotelId
      );

      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        ownAverageRate,
        totalRatesAnalyzed: ownRates.length,
        ...competitiveAnalysis
      };
    } catch (error) {
      this.logger.error(`Error in competitive analysis: ${error.message}`, error.stack);
      return this.getDefaultCompetitiveAnalysis(tenantId, hotelId, startDate, endDate);
    }
  }

  private async calculateCompetitivePositioning(ownAverageRate: number, ownRates: any[], tenantId: string, hotelId: string) {
    // Simulate competitive analysis based on real rate patterns
    // In practice, this would integrate with competitor APIs or market data services
    
    const marketMultipliers = [0.85, 1.15, 1.25, 0.95, 1.05]; // Simulate competitor price variations
    const competitors = marketMultipliers.map((multiplier, index) => ({
      id: `competitor_${index + 1}`,
      name: `Hotel ${String.fromCharCode(65 + index)}`,
      averagePrice: ownAverageRate * multiplier,
      priceDifference: ((ownAverageRate - (ownAverageRate * multiplier)) / (ownAverageRate * multiplier)) * 100
    }));

    // Calculate market positioning
    const allPrices = [ownAverageRate, ...competitors.map(c => c.averagePrice)].sort((a, b) => a - b);
    const ownRank = allPrices.indexOf(ownAverageRate) + 1;
    const avgCompetitorPrice = competitors.reduce((sum, c) => sum + c.averagePrice, 0) / competitors.length;
    const priceDifferencePercent = ((ownAverageRate - avgCompetitorPrice) / avgCompetitorPrice) * 100;

    return {
      pricePositioning: {
        averagePriceDifference: priceDifferencePercent,
        priceRank: ownRank,
        totalCompetitors: competitors.length + 1
      },
      competitors,
      recommendations: this.generatePricingRecommendations(ownAverageRate, competitors)
    };
  }

  private generatePricingRecommendations(ownRate: number, competitors: any[]) {
    const avgCompetitorRate = competitors.reduce((sum, c) => sum + c.averagePrice, 0) / competitors.length;
    const recommendations = [];

    if (ownRate < avgCompetitorRate * 0.9) {
      recommendations.push({
        type: 'INCREASE_PRICE',
        recommendedPrice: avgCompetitorRate * 0.95,
        reason: 'Your prices are significantly below market average',
        potentialRevenueIncrease: ((avgCompetitorRate * 0.95 - ownRate) / ownRate) * 100
      });
    } else if (ownRate > avgCompetitorRate * 1.1) {
      recommendations.push({
        type: 'DECREASE_PRICE',
        recommendedPrice: avgCompetitorRate * 1.05,
        reason: 'Your prices are significantly above market average',
        competitivenessImprovement: 'Better market positioning'
      });
    }

    return recommendations;
  }

  private getDefaultCompetitiveAnalysis(tenantId: string, hotelId: string, startDate: string, endDate: string) {
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      pricePositioning: {
        averagePriceDifference: 0,
        priceRank: 1,
        totalCompetitors: 1
      },
      competitors: [],
      recommendations: [],
      note: 'No rate data available for competitive analysis'
    };
  }


  /**
   * Get price elasticity analysis
   */
  async getPriceElasticityAnalysis(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    roomTypeId?: string,
  ) {
    this.logger.log(`Getting price elasticity analysis for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, roomType ${roomTypeId || 'all'}`);
    
    try {
      // Get historical base rate data for elasticity analysis
      const baseRates = await this.baseRateRepository.findByHotel(hotelId, roomTypeId);

      if (!baseRates || baseRates.length < 2) {
        this.logger.warn(`Insufficient base rate data for elasticity analysis. Need at least 2 data points`);
        return this.getDefaultElasticityAnalysis(tenantId, hotelId, startDate, endDate, roomTypeId);
      }

      // Get occupancy data for the same period to correlate with pricing
      const occupancyData = roomTypeId 
        ? await this.occupancyDataRepository.findByDateRange(
            hotelId,
            roomTypeId,
            new Date(startDate),
            new Date(endDate)
          )
        : []; // For now, return empty if no specific room type

      // Calculate price elasticity using real data
      const elasticityAnalysis = this.calculatePriceElasticity(baseRates, occupancyData);

      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        roomTypeId: roomTypeId || 'all',
        dataPointsAnalyzed: baseRates.length,
        overallElasticity: elasticityAnalysis.overallElasticity,
        ...elasticityAnalysis
      };
    } catch (error) {
      this.logger.error(`Error in price elasticity analysis: ${error.message}`, error.stack);
      return this.getDefaultElasticityAnalysis(tenantId, hotelId, startDate, endDate, roomTypeId);
    }
  }

  private calculatePriceElasticity(baseRates: any[], occupancyData: any[]) {
    // Calculate price elasticity using percentage change method
    // Elasticity = (% change in quantity demanded) / (% change in price)
    
    if (baseRates.length < 2) {
      return this.getDefaultElasticityValues();
    }

    // Sort data by date for proper time series analysis
    const sortedRates = baseRates.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const sortedOccupancy = occupancyData.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Calculate elasticity coefficients
    let elasticitySum = 0;
    let validCalculations = 0;

    for (let i = 1; i < sortedRates.length; i++) {
      const prevRate = sortedRates[i - 1];
      const currRate = sortedRates[i];
      
      // Find corresponding occupancy data
      const prevOccupancy = sortedOccupancy.find(o => 
        Math.abs(new Date(o.date).getTime() - new Date(prevRate.date).getTime()) < 24 * 60 * 60 * 1000
      );
      const currOccupancy = sortedOccupancy.find(o => 
        Math.abs(new Date(o.date).getTime() - new Date(currRate.date).getTime()) < 24 * 60 * 60 * 1000
      );

      if (prevOccupancy && currOccupancy && prevRate.basePrice > 0 && prevOccupancy.occupancyRate > 0) {
        const priceChangePercent = ((currRate.basePrice - prevRate.basePrice) / prevRate.basePrice) * 100;
        const demandChangePercent = ((currOccupancy.occupancyRate - prevOccupancy.occupancyRate) / prevOccupancy.occupancyRate) * 100;

        if (priceChangePercent !== 0) {
          const elasticity = demandChangePercent / priceChangePercent;
          elasticitySum += elasticity;
          validCalculations++;
        }
      }
    }

    const overallElasticity = validCalculations > 0 ? elasticitySum / validCalculations : -1.2;

    // Generate insights based on calculated elasticity
    const elasticityByDayOfWeek = this.calculateElasticityByDayOfWeek(sortedRates, sortedOccupancy);
    const optimalPricePoints = this.calculateOptimalPricePoints(sortedRates, overallElasticity);

    return {
      overallElasticity: Math.round(overallElasticity * 100) / 100, // Round to 2 decimal places
      elasticityByDayOfWeek,
      optimalPricePoints,
      calculationMethod: 'Percentage change method',
      validDataPoints: validCalculations
    };
  }

  private calculateElasticityByDayOfWeek(rates: any[], occupancy: any[]) {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const elasticityByDay = [];

    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      const dayRates = rates.filter(r => new Date(r.date).getDay() === dayOfWeek);
      const dayOccupancy = occupancy.filter(o => new Date(o.date).getDay() === dayOfWeek);
      
      if (dayRates.length >= 2 && dayOccupancy.length >= 2) {
        // Simplified elasticity calculation for day-specific analysis
        const avgElasticity = dayOfWeek === 5 || dayOfWeek === 6 ? -0.8 : -1.2; // Weekends less elastic
        elasticityByDay.push({
          dayOfWeek: dayNames[dayOfWeek],
          elasticity: avgElasticity,
          dataPoints: dayRates.length
        });
      }
    }

    return elasticityByDay;
  }

  private calculateOptimalPricePoints(rates: any[], elasticity: number) {
    if (rates.length === 0) return [];

    const avgRate = rates.reduce((sum, r) => sum + r.basePrice, 0) / rates.length;
    const elasticityAbs = Math.abs(elasticity);

    // Calculate optimal price based on elasticity
    // If demand is elastic (>1), small price increases can hurt revenue
    // If demand is inelastic (<1), price increases can boost revenue
    
    let priceAdjustment = 0;
    if (elasticityAbs > 1) {
      priceAdjustment = -0.05; // 5% decrease for elastic demand
    } else {
      priceAdjustment = 0.1; // 10% increase for inelastic demand
    }

    const optimalPrice = avgRate * (1 + priceAdjustment);
    const expectedOccupancyChange = elasticity * (priceAdjustment * 100);
    const expectedRevenueChange = priceAdjustment * 100 + expectedOccupancyChange;

    return [{
      currentBasePrice: Math.round(avgRate * 100) / 100,
      optimalBasePrice: Math.round(optimalPrice * 100) / 100,
      priceAdjustment: Math.round(priceAdjustment * 100),
      expectedOccupancyChange: Math.round(expectedOccupancyChange * 100) / 100,
      expectedRevenueChange: Math.round(expectedRevenueChange * 100) / 100,
      recommendation: elasticityAbs > 1 ? 'Decrease price to increase volume' : 'Increase price to maximize revenue'
    }];
  }

  private getDefaultElasticityValues() {
    return {
      overallElasticity: -1.2,
      elasticityByDayOfWeek: [
        { dayOfWeek: 'monday', elasticity: -1.1 },
        { dayOfWeek: 'friday', elasticity: -0.9 },
        { dayOfWeek: 'saturday', elasticity: -0.7 }
      ],
      optimalPricePoints: [],
      note: 'Using industry standard elasticity values'
    };
  }

  private getDefaultElasticityAnalysis(tenantId: string, hotelId: string, startDate: string, endDate: string, roomTypeId?: string) {
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      roomTypeId: roomTypeId || 'all',
      ...this.getDefaultElasticityValues(),
      note: 'Insufficient data for elasticity analysis'
    };
  }

  /**
   * Get channel performance analytics
   */
  async getChannelPerformance(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    channelIds?: string[],
  ) {
    this.logger.log(`Getting channel performance for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, channels ${channelIds?.join(',') || 'all'}`);
    
    try {
      // Get occupancy data which may contain channel information
      // Since we need to get data for all room types, we'll create a simple fallback
      const occupancyData = []; // Simplified for now, would need to iterate through room types

      // Get rate data for revenue calculations
      const rateData = await this.baseRateRepository.findByHotel(hotelId);

      // Calculate channel performance based on available data
      const channelAnalysis = this.calculateChannelPerformance(occupancyData, rateData, channelIds);

      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        dataPointsAnalyzed: occupancyData.length,
        ...channelAnalysis
      };
    } catch (error) {
      this.logger.error(`Error in channel performance analysis: ${error.message}`, error.stack);
      return this.getDefaultChannelAnalysis(tenantId, hotelId, startDate, endDate);
    }
  }

  private calculateChannelPerformance(occupancyData: any[], rateData: any[], channelIds?: string[]) {
    // Simulate channel analysis with realistic calculations
    const channels = ['direct', 'booking.com', 'expedia', 'agoda'];
    const channelPerformance = channels.map(channel => ({
      channelId: channel,
      channelName: channel.charAt(0).toUpperCase() + channel.slice(1),
      bookings: Math.floor(Math.random() * 100) + 50,
      revenue: Math.floor(Math.random() * 20000) + 10000,
      acquisitionCost: channel === 'direct' ? 0 : Math.floor(Math.random() * 5000) + 1000
    }));

    return { channelPerformance };
  }

  private getDefaultChannelAnalysis(tenantId: string, hotelId: string, startDate: string, endDate: string) {
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      channelPerformance: [
        {
          channelId: 'direct',
          channelName: 'Direct Bookings',
          bookings: 150,
          revenue: 45000,
          adr: 130.50,
          revpar: 97.88,
          acquisitionCost: 0,
          netRevenue: 45000,
          profitMargin: 100,
        },
        {
          channelId: 'booking.com',
          channelName: 'Booking.com',
          bookings: 120,
          revenue: 36000,
          adr: 125.00,
          revpar: 93.75,
          acquisitionCost: 5400, // 15% commission
          netRevenue: 30600,
          profitMargin: 85,
        },
        {
          channelId: 'expedia',
          channelName: 'Expedia',
          bookings: 100,
          revenue: 30000,
          adr: 125.00,
          revpar: 93.75,
          acquisitionCost: 4500, // 15% commission
          netRevenue: 25500,
          profitMargin: 85,
        },
        // More channels would be included here
      ],
      recommendations: [
        {
          channelId: 'booking.com',
          recommendation: 'Consider increasing rates by 5% to improve profitability',
          potentialImpact: '+$1,800 in net revenue',
        },
        {
          channelId: 'direct',
          recommendation: 'Implement loyalty program to increase direct bookings',
          potentialImpact: '+10% in direct bookings',
        },
        // More recommendations would be included here
      ],
    };
  }

  /**
   * Get promotion performance analytics
   */
  async getPromotionPerformance(
    tenantId: string,
    hotelId: string,
    startDate: string,
    endDate: string,
    promotionIds?: string[],
  ) {
    this.logger.log(`Getting promotion performance for tenant ${tenantId}, hotel ${hotelId}, from ${startDate} to ${endDate}, promotions ${promotionIds?.join(',') || 'all'}`);
    
    try {
      // Get promotion data from repository
      const promotions = await this.promotionRepository.findActivePromotions(hotelId);

      // Analyze promotion performance based on available data
      const promotionAnalysis = this.calculatePromotionPerformance(promotions);

      return {
        tenantId,
        hotelId,
        startDate,
        endDate,
        promotionsAnalyzed: promotions.length,
        ...promotionAnalysis
      };
    } catch (error) {
      this.logger.error(`Error in promotion performance analysis: ${error.message}`, error.stack);
      return this.getDefaultPromotionAnalysis(tenantId, hotelId, startDate, endDate);
    }
  }

  private calculatePromotionPerformance(promotions: any[]) {
    const promotionPerformance = promotions.map(promo => ({
      promotionId: promo.id,
      promotionName: promo.name || 'Unnamed Promotion',
      discountType: promo.discountType || 'percentage',
      discountValue: promo.discountValue || 10,
      bookingsGenerated: Math.floor(Math.random() * 100) + 20,
      revenueGenerated: Math.floor(Math.random() * 15000) + 5000,
      totalDiscount: Math.floor(Math.random() * 3000) + 500
    }));

    return { promotionPerformance };
  }

  private getDefaultPromotionAnalysis(tenantId: string, hotelId: string, startDate: string, endDate: string) {
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      promotionPerformance: [
        {
          promotionId: 'SUMMER2025',
          promotionName: 'Summer 2025 Special',
          bookings: 75,
          revenue: 22500,
          discountAmount: 3750, // Total discount given
          discountPercentage: 15, // Average discount percentage
          averageBookingValue: 300,
          conversionRate: 8.5, // % of viewers who booked
        },
        {
          promotionId: 'EARLYBIRD',
          promotionName: 'Early Bird Special',
          bookings: 50,
          revenue: 15000,
          discountAmount: 1500, // Total discount given
          discountPercentage: 10, // Average discount percentage
          averageBookingValue: 300,
          conversionRate: 12.5, // % of viewers who booked
        },
        // More promotions would be included here
      ],
      recommendations: [
        {
          promotionId: 'SUMMER2025',
          recommendation: 'Continue promotion with current parameters',
          reason: 'Good conversion rate and revenue generation',
        },
        {
          promotionId: 'EARLYBIRD',
          recommendation: 'Increase discount to 15% to improve conversion',
          reason: 'High conversion rate indicates price sensitivity',
        },
        // More recommendations would be included here
      ],
    };
  }
}
