import { Controller, Get, Post, Put, Delete, Body, Param, Query, HttpException, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { RatePlanService } from './rate-plan.service';
import { CreateRatePlanDto } from './dto/create-rate-plan.dto';
import { UpdateRatePlanDto } from './dto/update-rate-plan.dto';
import { CreateChannelMappingDto } from './dto/create-channel-mapping.dto';

@ApiTags('Rate Plans')
@Controller('rate-plans')
export class RatePlansController {
  constructor(private readonly ratePlanService: RatePlanService) {}

  @Get()
  @ApiOperation({ summary: 'Get all rate plans for a hotel' })
  @ApiQuery({ name: 'tenantId', required: true })
  @ApiQuery({ name: 'hotelId', required: true })
  @ApiResponse({ status: 200, description: 'Rate plans retrieved successfully' })
  async findAll(@Query('tenantId') tenantId: string, @Query('hotelId') hotelId: string) {
    try {
      if (!tenantId || !hotelId) {
        throw new HttpException('tenantId and hotelId are required', HttpStatus.BAD_REQUEST);
      }

      const ratePlans = await this.ratePlanService.findByHotel(tenantId, hotelId);
      return ratePlans;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post()
  @ApiOperation({ summary: 'Create a new rate plan' })
  @ApiResponse({ status: 201, description: 'Rate plan created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  async create(@Body() dto: CreateRatePlanDto) {
    try {
      const ratePlan = await this.ratePlanService.create(dto);
      return ratePlan;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get rate plan by ID' })
  @ApiResponse({ status: 200, description: 'Rate plan retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Rate plan not found' })
  async findById(@Param('id') id: string) {
    try {
      const ratePlan = await this.ratePlanService.getRatePlanWithParent(id);
      const channelMappings = await this.ratePlanService.getChannelMappings(id);

      return {
        ...ratePlan,
        channelMappings,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.NOT_FOUND);
    }
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update rate plan' })
  @ApiResponse({ status: 200, description: 'Rate plan updated successfully' })
  @ApiResponse({ status: 404, description: 'Rate plan not found' })
  async update(@Param('id') id: string, @Body() dto: UpdateRatePlanDto) {
    try {
      const ratePlan = await this.ratePlanService.update(id, dto);
      return ratePlan;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete rate plan (soft delete)' })
  @ApiResponse({ status: 200, description: 'Rate plan deleted successfully' })
  @ApiResponse({ status: 400, description: 'Cannot delete rate plan - in use' })
  async delete(@Param('id') id: string) {
    try {
      await this.ratePlanService.delete(id);
      return { message: 'Rate plan deleted successfully' };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Get(':id/channel-mappings')
  @ApiOperation({ summary: 'Get all channel mappings for a rate plan' })
  @ApiResponse({ status: 200, description: 'Channel mappings retrieved successfully' })
  async getChannelMappings(@Param('id') id: string) {
    try {
      const mappings = await this.ratePlanService.getChannelMappings(id);
      return mappings;
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post(':id/channel-mappings')
  @ApiOperation({ summary: 'Add channel mapping to rate plan' })
  @ApiResponse({ status: 201, description: 'Channel mapping created successfully' })
  @ApiResponse({ status: 400, description: 'Mapping already exists' })
  async addChannelMapping(@Param('id') id: string, @Body() dto: CreateChannelMappingDto) {
    try {
      const mapping = await this.ratePlanService.addChannelMapping(id, dto);
      return mapping;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Delete('channel-mappings/:mappingId')
  @ApiOperation({ summary: 'Remove channel mapping' })
  @ApiResponse({ status: 200, description: 'Channel mapping removed successfully' })
  async removeChannelMapping(@Param('mappingId') mappingId: string) {
    try {
      await this.ratePlanService.removeChannelMapping(mappingId);
      return { message: 'Channel mapping removed successfully' };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.NOT_FOUND);
    }
  }

  @Get(':id/calculate-price')
  @ApiOperation({ summary: 'Calculate derived price for a rate plan' })
  @ApiQuery({ name: 'basePrice', required: true, type: Number })
  @ApiResponse({ status: 200, description: 'Price calculated successfully' })
  async calculatePrice(@Param('id') id: string, @Query('basePrice') basePrice: string) {
    try {
      const basePriceNum = parseFloat(basePrice);
      if (isNaN(basePriceNum)) {
        throw new HttpException('Invalid basePrice', HttpStatus.BAD_REQUEST);
      }

      const ratePlan = await this.ratePlanService.getRatePlanWithParent(id);
      const finalPrice = await this.ratePlanService.calculateFinalPrice(id, basePriceNum);

      return {
        ratePlanId: id,
        ratePlanName: ratePlan.name,
        type: ratePlan.type,
        basePrice: basePriceNum,
        derivationType: ratePlan.derivationType,
        derivationValue: ratePlan.derivationValue,
        calculatedPrice: finalPrice,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }
}
