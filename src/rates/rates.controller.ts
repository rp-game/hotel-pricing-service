import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RatesService } from './rates.service';
import { GetRatesDto } from './dto/get-rates.dto';
import { CalculateRateDto } from './dto/calculate-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { SyncRatesDto } from './dto/sync-rates.dto';
import { CreateRateDto } from './dto/create-rate.dto';
import { BulkRateDto } from './dto/bulk-rate.dto';

@ApiTags('rates')
@Controller('rates')
export class RatesController {
  constructor(private readonly ratesService: RatesService) {}

  @Get()
  @ApiOperation({ summary: 'Get room rates based on criteria' })
  @ApiResponse({ status: 200, description: 'Returns room rates based on the provided criteria' })
  async getRates(@Query() getRatesDto: GetRatesDto) {
    return this.ratesService.getRates(getRatesDto);
  }

  @Post('calculate')
  @ApiOperation({ summary: 'Calculate real-time rates based on input parameters' })
  @ApiResponse({ status: 200, description: 'Returns calculated rates' })
  async calculateRate(@Body() calculateRateDto: CalculateRateDto) {
    return this.ratesService.calculateRate(calculateRateDto);
  }

  @Put('update')
  @ApiOperation({ summary: 'Update room rates' })
  @ApiResponse({ status: 200, description: 'Returns updated rates' })
  async updateRate(@Body() updateRateDto: UpdateRateDto) {
    return this.ratesService.updateRate(updateRateDto);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Synchronize rates with OTA channels' })
  @ApiResponse({ status: 200, description: 'Returns sync status' })
  async syncRates(@Body() syncRatesDto: SyncRatesDto) {
    return this.ratesService.syncRates(syncRatesDto);
  }

  @Post('dynamic-calculate')
  @ApiOperation({ summary: 'Calculate dynamic pricing with real-time adjustments' })
  @ApiResponse({ status: 200, description: 'Returns dynamic pricing calculation' })
  async calculateDynamicRate(
    @Body() body: {
      tenantId: string;
      hotelId: string;
      roomTypeId: string;
      checkIn: string;
      checkOut: string;
      guests?: number;
    }
  ) {
    return this.ratesService.calculateDynamicRate(
      body.tenantId,
      body.hotelId,
      body.roomTypeId,
      body.checkIn,
      body.checkOut,
      body.guests || 1
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get specific rate by ID' })
  @ApiResponse({ status: 200, description: 'Returns the specific rate details' })
  @ApiResponse({ status: 404, description: 'Rate not found' })
  async getRateById(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.ratesService.getRateById(id, tenantId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new rate' })
  @ApiResponse({ status: 201, description: 'Rate created successfully' })
  async createRate(@Body() createRateDto: CreateRateDto) {
    return this.ratesService.createRate(createRateDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update specific rate by ID' })
  @ApiResponse({ status: 200, description: 'Rate updated successfully' })
  @ApiResponse({ status: 404, description: 'Rate not found' })
  async updateRateById(
    @Param('id') id: string,
    @Body() updateRateDto: UpdateRateDto,
  ) {
    return this.ratesService.updateRateById(id, updateRateDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete specific rate by ID' })
  @ApiResponse({ status: 200, description: 'Rate deleted successfully' })
  @ApiResponse({ status: 404, description: 'Rate not found' })
  async deleteRate(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.ratesService.deleteRate(id, tenantId);
  }

  @Get('room-type/:roomTypeId')
  @ApiOperation({ summary: 'Get rates for specific room type' })
  @ApiResponse({ status: 200, description: 'Returns rates for the specified room type' })
  async getRatesByRoomType(
    @Param('roomTypeId') roomTypeId: string,
    @Query() query: any,
  ) {
    return this.ratesService.getRatesByRoomType(roomTypeId, query);
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Create multiple rates in bulk' })
  @ApiResponse({ status: 201, description: 'Bulk rates created successfully' })
  async createBulkRates(@Body() bulkCreateDto: BulkRateDto) {
    return this.ratesService.createBulkRates(bulkCreateDto);
  }

  @Put('bulk')
  @ApiOperation({ summary: 'Update multiple rates in bulk' })
  @ApiResponse({ status: 200, description: 'Bulk rates updated successfully' })
  async updateBulkRates(@Body() bulkUpdateDto: BulkRateDto) {
    return this.ratesService.updateBulkRates(bulkUpdateDto);
  }
}
