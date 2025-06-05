import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseRatesService } from './base-rates.service';
import { CreateBaseRateDto } from './dto/create-base-rate.dto';
import { UpdateBaseRateDto } from './dto/update-base-rate.dto';
import { GetBaseRatesDto } from './dto/get-base-rates.dto';
import { SetSeasonalRateDto } from './dto/set-seasonal-rate.dto';
import { SetChannelRateDto } from './dto/set-channel-rate.dto';

@ApiTags('base-rates')
@Controller('base-rates')
export class BaseRatesController {
  constructor(private readonly baseRatesService: BaseRatesService) {}

  @Get()
  @ApiOperation({ summary: 'Get base rates for room types' })
  @ApiResponse({ status: 200, description: 'Returns base rates for room types' })
  async getBaseRates(@Query() getBaseRatesDto: GetBaseRatesDto) {
    return this.baseRatesService.getBaseRates(getBaseRatesDto);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new base rate for a room type' })
  @ApiResponse({ status: 201, description: 'Base rate created successfully' })
  async createBaseRate(@Body() createBaseRateDto: CreateBaseRateDto) {
    return this.baseRatesService.createBaseRate(createBaseRateDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a base rate' })
  @ApiParam({ name: 'id', description: 'Base rate ID' })
  @ApiResponse({ status: 200, description: 'Base rate updated successfully' })
  async updateBaseRate(
    @Param('id') id: string,
    @Body() updateBaseRateDto: UpdateBaseRateDto,
  ) {
    return this.baseRatesService.updateBaseRate(id, updateBaseRateDto);
  }

  @Post('seasonal')
  @ApiOperation({ summary: 'Set seasonal rates for room types' })
  @ApiResponse({ status: 201, description: 'Seasonal rates set successfully' })
  async setSeasonalRate(@Body() setSeasonalRateDto: SetSeasonalRateDto) {
    return this.baseRatesService.setSeasonalRate(setSeasonalRateDto);
  }

  @Get('seasonal')
  @ApiOperation({ summary: 'Get seasonal rates' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'seasonId', required: false, description: 'Season ID' })
  @ApiResponse({ status: 200, description: 'Returns seasonal rates' })
  async getSeasonalRates(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('seasonId') seasonId?: string,
  ) {
    return this.baseRatesService.getSeasonalRates(tenantId, hotelId, seasonId);
  }

  @Post('channel')
  @ApiOperation({ summary: 'Set channel-specific rates' })
  @ApiResponse({ status: 201, description: 'Channel rates set successfully' })
  async setChannelRate(@Body() setChannelRateDto: SetChannelRateDto) {
    return this.baseRatesService.setChannelRate(setChannelRateDto);
  }

  @Get('channel')
  @ApiOperation({ summary: 'Get channel-specific rates' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'channelId', required: false, description: 'Channel ID' })
  @ApiResponse({ status: 200, description: 'Returns channel-specific rates' })
  async getChannelRates(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('channelId') channelId?: string,
  ) {
    return this.baseRatesService.getChannelRates(tenantId, hotelId, channelId);
  }

  @Get('occupancy-rules')
  @ApiOperation({ summary: 'Get occupancy-based pricing rules' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: 200, description: 'Returns occupancy-based pricing rules' })
  async getOccupancyRules(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    return this.baseRatesService.getOccupancyRules(tenantId, hotelId);
  }

  @Put('occupancy-rules')
  @ApiOperation({ summary: 'Update occupancy-based pricing rules' })
  @ApiResponse({ status: 200, description: 'Occupancy rules updated successfully' })
  async updateOccupancyRules(
    @Body() updateOccupancyRulesDto: any,
  ) {
    return this.baseRatesService.updateOccupancyRules(updateOccupancyRulesDto);
  }

  @Get('length-of-stay-rules')
  @ApiOperation({ summary: 'Get length-of-stay pricing rules' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: 200, description: 'Returns length-of-stay pricing rules' })
  async getLengthOfStayRules(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    return this.baseRatesService.getLengthOfStayRules(tenantId, hotelId);
  }

  @Put('length-of-stay-rules')
  @ApiOperation({ summary: 'Update length-of-stay pricing rules' })
  @ApiResponse({ status: 200, description: 'Length-of-stay rules updated successfully' })
  async updateLengthOfStayRules(
    @Body() updateLengthOfStayRulesDto: any,
  ) {
    return this.baseRatesService.updateLengthOfStayRules(updateLengthOfStayRulesDto);
  }
}
