import { Injectable, Logger } from '@nestjs/common';
import { OccupancyDataRepository, BaseRateRepository, PromotionRepository } from 'src/database/repositories';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    private readonly occupancyDataRepository: OccupancyDataRepository,
    private readonly baseRateRepository: BaseRateRepository,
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
    
    // TODO: Implement actual competitive analysis logic
    // This would typically involve:
    // 1. Querying competitor pricing data (from external APIs or stored data)
    // 2. Comparing with own pricing
    // 3. Calculating price positioning and market share

    // Mock response for now
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      pricePositioning: {
        averagePriceDifference: -5.2, // 5.2% lower than competitors
        priceRank: 3, // 3rd lowest price among competitors
      },
      competitors: [
        {
          id: 'competitor1',
          name: 'Grand Hotel',
          averagePrice: 135.50,
          priceDifference: -7.38, // 7.38% lower than this competitor
          priceByDate: [
            { date: '2025-06-01', price: 140.25 },
            { date: '2025-06-02', price: 130.75 },
            // More data would be included here
          ],
        },
        {
          id: 'competitor2',
          name: 'Luxury Suites',
          averagePrice: 165.25,
          priceDifference: -24.05, // 24.05% lower than this competitor
          priceByDate: [
            { date: '2025-06-01', price: 170.50 },
            { date: '2025-06-02', price: 160.00 },
            // More data would be included here
          ],
        },
        // More competitors would be included here
      ],
      recommendations: [
        {
          date: '2025-06-05',
          currentPrice: 125.50,
          recommendedPrice: 135.00,
          reason: 'Competitor prices are increasing for this date',
        },
        {
          date: '2025-06-10',
          currentPrice: 125.50,
          recommendedPrice: 115.00,
          reason: 'Competitor prices are decreasing for this date',
        },
        // More recommendations would be included here
      ],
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
    
    // TODO: Implement actual price elasticity analysis logic
    // This would typically involve:
    // 1. Analyzing historical price changes and corresponding demand changes
    // 2. Calculating price elasticity coefficients
    // 3. Providing optimal price points

    // Mock response for now
    return {
      tenantId,
      hotelId,
      startDate,
      endDate,
      roomTypeId: roomTypeId || 'all',
      overallElasticity: -1.2, // Price elasticity coefficient
      elasticityByRoomType: roomTypeId ? undefined : [
        { roomType: 'standard', elasticity: -1.5 },
        { roomType: 'deluxe', elasticity: -0.9 },
        // More data would be included here
      ],
      elasticityByDayOfWeek: [
        { dayOfWeek: 'monday', elasticity: -1.1 },
        { dayOfWeek: 'tuesday', elasticity: -1.2 },
        { dayOfWeek: 'wednesday', elasticity: -1.2 },
        { dayOfWeek: 'thursday', elasticity: -1.3 },
        { dayOfWeek: 'friday', elasticity: -0.9 },
        { dayOfWeek: 'saturday', elasticity: -0.7 },
        { dayOfWeek: 'sunday', elasticity: -1.0 },
      ],
      optimalPricePoints: [
        {
          roomType: roomTypeId || 'standard',
          currentBasePrice: 100,
          optimalBasePrice: 110,
          expectedOccupancyChange: -5, // 5% decrease in occupancy
          expectedRevenueChange: 4.5, // 4.5% increase in revenue
        },
        // More optimal price points would be included here if roomTypeId is not specified
      ],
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
    
    // TODO: Implement actual channel performance analytics logic
    // This would typically involve:
    // 1. Querying booking data by distribution channel
    // 2. Calculating revenue, ADR, and RevPAR by channel
    // 3. Analyzing channel profitability

    // Mock response for now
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
    
    // TODO: Implement actual promotion performance analytics logic
    // This would typically involve:
    // 1. Querying booking data with promotion codes
    // 2. Calculating revenue, discount amounts, and ROI
    // 3. Analyzing promotion effectiveness

    // Mock response for now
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
