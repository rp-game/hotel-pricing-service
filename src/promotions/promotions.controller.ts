import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PromotionsService } from './promotions.service';
import { GetPromotionsDto } from './dto/get-promotions.dto';
import { CreatePromotionDto } from './dto/create-promotion.dto';
import { ValidatePromotionDto } from './dto/validate-promotion.dto';

@ApiTags('promotions')
@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get available promotions' })
  @ApiResponse({ status: 200, description: 'Returns a list of available promotions' })
  async getPromotions(@Query() getPromotionsDto: GetPromotionsDto) {
    return this.promotionsService.getPromotions(getPromotionsDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get promotion by ID' })
  @ApiParam({ name: 'id', description: 'Promotion ID' })
  @ApiResponse({ status: 200, description: 'Returns the promotion details' })
  @ApiResponse({ status: 404, description: 'Promotion not found' })
  async getPromotionById(@Param('id') id: string) {
    return this.promotionsService.getPromotionById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new promotion' })
  @ApiResponse({ status: 201, description: 'Promotion created successfully' })
  async createPromotion(@Body() createPromotionDto: CreatePromotionDto) {
    return this.promotionsService.createPromotion(createPromotionDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a promotion' })
  @ApiParam({ name: 'id', description: 'Promotion ID' })
  @ApiResponse({ status: 200, description: 'Promotion updated successfully' })
  @ApiResponse({ status: 404, description: 'Promotion not found' })
  async updatePromotion(
    @Param('id') id: string,
    @Body() updatePromotionDto: Partial<CreatePromotionDto>,
  ) {
    return this.promotionsService.updatePromotion(id, updatePromotionDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete (deactivate) a promotion' })
  @ApiParam({ name: 'id', description: 'Promotion ID' })
  @ApiResponse({ status: 200, description: 'Promotion deactivated successfully' })
  @ApiResponse({ status: 404, description: 'Promotion not found' })
  async deletePromotion(@Param('id') id: string) {
    return this.promotionsService.deactivatePromotion(id);
  }

  @Post('validate')
  @ApiOperation({ summary: 'Validate a promotion code' })
  @ApiResponse({ status: 200, description: 'Returns validation result and applicable discount' })
  async validatePromotion(@Body() validatePromotionDto: ValidatePromotionDto) {
    return this.promotionsService.validatePromotion(validatePromotionDto);
  }

}
