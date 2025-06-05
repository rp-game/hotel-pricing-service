import { Body, Controller, Get, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { YieldManagementService } from './yield-management.service';
import { SetDynamicPricingRulesDto } from './dto/set-dynamic-pricing-rules.dto';
import { GetDemandForecastDto } from './dto/get-demand-forecast.dto';
import { UpdateOccupancyDataDto } from './dto/update-occupancy-data.dto';

@ApiTags('yield-management')
@Controller('yield-management')
export class YieldManagementController {
  constructor(private readonly yieldManagementService: YieldManagementService) {}

  @Get('dynamic-pricing-rules')
  @ApiOperation({ summary: 'Get dynamic pricing rules' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: 200, description: 'Returns dynamic pricing rules' })
  async getDynamicPricingRules(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    return this.yieldManagementService.getDynamicPricingRules(tenantId, hotelId);
  }

  @Put('dynamic-pricing-rules')
  @ApiOperation({ summary: 'Set dynamic pricing rules' })
  @ApiResponse({ status: 200, description: 'Dynamic pricing rules updated successfully' })
  async setDynamicPricingRules(
    @Body() setDynamicPricingRulesDto: SetDynamicPricingRulesDto,
  ) {
    return this.yieldManagementService.setDynamicPricingRules(setDynamicPricingRulesDto);
  }

  @Get('demand-forecast')
  @ApiOperation({ summary: 'Get demand forecast' })
  @ApiResponse({ status: 200, description: 'Returns demand forecast data' })
  async getDemandForecast(
    @Query() getDemandForecastDto: GetDemandForecastDto,
  ) {
    return this.yieldManagementService.getDemandForecast(getDemandForecastDto);
  }

  @Post('occupancy-data')
  @ApiOperation({ summary: 'Update occupancy data for yield management' })
  @ApiResponse({ status: 200, description: 'Occupancy data updated successfully' })
  async updateOccupancyData(
    @Body() updateOccupancyDataDto: UpdateOccupancyDataDto,
  ) {
    return this.yieldManagementService.updateOccupancyData(updateOccupancyDataDto);
  }

  @Get('price-recommendations')
  @ApiOperation({ summary: 'Get price recommendations based on yield management' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'roomTypeId', required: false, description: 'Room type ID' })
  @ApiResponse({ status: 200, description: 'Returns price recommendations' })
  async getPriceRecommendations(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('roomTypeId') roomTypeId?: string,
  ) {
    return this.yieldManagementService.getPriceRecommendations(
      tenantId,
      hotelId,
      startDate,
      endDate,
      roomTypeId,
    );
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get yield management analytics' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'metrics', required: false, description: 'Metrics to include (comma-separated)' })
  @ApiResponse({ status: 200, description: 'Returns yield management analytics' })
  async getAnalytics(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('metrics') metrics?: string,
  ) {
    const metricsArray = metrics ? metrics.split(',') : undefined;
    return this.yieldManagementService.getAnalytics(
      tenantId,
      hotelId,
      startDate,
      endDate,
      metricsArray,
    );
  }
}
