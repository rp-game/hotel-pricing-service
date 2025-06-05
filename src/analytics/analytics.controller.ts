import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('revenue')
  @ApiOperation({ summary: 'Get revenue analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'groupBy', required: false, description: 'Group by (day, week, month)' })
  @ApiResponse({ status: 200, description: 'Returns revenue analytics' })
  async getRevenueAnalytics(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('groupBy') groupBy?: string,
  ) {
    return this.analyticsService.getRevenueAnalytics(
      tenantId,
      hotelId,
      startDate,
      endDate,
      groupBy,
    );
  }

  @Get('adr')
  @ApiOperation({ summary: 'Get Average Daily Rate (ADR) analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'groupBy', required: false, description: 'Group by (day, week, month)' })
  @ApiResponse({ status: 200, description: 'Returns ADR analytics' })
  async getAdrAnalytics(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('groupBy') groupBy?: string,
  ) {
    return this.analyticsService.getAdrAnalytics(
      tenantId,
      hotelId,
      startDate,
      endDate,
      groupBy,
    );
  }

  @Get('revpar')
  @ApiOperation({ summary: 'Get Revenue Per Available Room (RevPAR) analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'groupBy', required: false, description: 'Group by (day, week, month)' })
  @ApiResponse({ status: 200, description: 'Returns RevPAR analytics' })
  async getRevparAnalytics(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('groupBy') groupBy?: string,
  ) {
    return this.analyticsService.getRevparAnalytics(
      tenantId,
      hotelId,
      startDate,
      endDate,
      groupBy,
    );
  }

  @Get('competitive-analysis')
  @ApiOperation({ summary: 'Get competitive pricing analysis' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'competitors', required: false, description: 'Competitor IDs (comma-separated)' })
  @ApiResponse({ status: 200, description: 'Returns competitive pricing analysis' })
  async getCompetitiveAnalysis(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('competitors') competitors?: string,
  ) {
    const competitorIds = competitors ? competitors.split(',') : undefined;
    return this.analyticsService.getCompetitiveAnalysis(
      tenantId,
      hotelId,
      startDate,
      endDate,
      competitorIds,
    );
  }

  @Get('price-elasticity')
  @ApiOperation({ summary: 'Get price elasticity analysis' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'roomTypeId', required: false, description: 'Room type ID' })
  @ApiResponse({ status: 200, description: 'Returns price elasticity analysis' })
  async getPriceElasticityAnalysis(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('roomTypeId') roomTypeId?: string,
  ) {
    return this.analyticsService.getPriceElasticityAnalysis(
      tenantId,
      hotelId,
      startDate,
      endDate,
      roomTypeId,
    );
  }

  @Get('channel-performance')
  @ApiOperation({ summary: 'Get channel performance analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'channels', required: false, description: 'Channel IDs (comma-separated)' })
  @ApiResponse({ status: 200, description: 'Returns channel performance analytics' })
  async getChannelPerformance(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('channels') channels?: string,
  ) {
    const channelIds = channels ? channels.split(',') : undefined;
    return this.analyticsService.getChannelPerformance(
      tenantId,
      hotelId,
      startDate,
      endDate,
      channelIds,
    );
  }

  @Get('promotion-performance')
  @ApiOperation({ summary: 'Get promotion performance analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'promotionIds', required: false, description: 'Promotion IDs (comma-separated)' })
  @ApiResponse({ status: 200, description: 'Returns promotion performance analytics' })
  async getPromotionPerformance(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('promotionIds') promotionIds?: string,
  ) {
    const promotionIdArray = promotionIds ? promotionIds.split(',') : undefined;
    return this.analyticsService.getPromotionPerformance(
      tenantId,
      hotelId,
      startDate,
      endDate,
      promotionIdArray,
    );
  }
}
