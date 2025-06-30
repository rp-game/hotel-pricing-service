import { Body, Controller, Get, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RatesService } from './rates.service';
import { GetRatesDto } from './dto/get-rates.dto';
import { CalculateRateDto } from './dto/calculate-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { SyncRatesDto } from './dto/sync-rates.dto';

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
}
