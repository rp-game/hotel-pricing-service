import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class GetPromotionPerformanceAnalyticsDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Start date for analytics', example: '2025-01-01' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'End date for analytics', example: '2025-12-31' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiProperty({ description: 'Promotion IDs (optional)', example: ['promo-123', 'promo-456'], required: false })
  @IsArray()
  @IsOptional()
  promotionIds?: string[];

  @ApiProperty({ description: 'Room type ID (optional)', example: '123e4567-e89b-12d3-a456-426614174002', required: false })
  @IsUUID()
  @IsOptional()
  roomTypeId?: string;

  @ApiProperty({ description: 'Channel (optional)', example: 'direct', required: false })
  @IsString()
  @IsOptional()
  channel?: string;

  @ApiProperty({ description: 'Granularity of data (daily, weekly, monthly)', example: 'monthly', required: false })
  @IsString()
  @IsOptional()
  granularity?: 'daily' | 'weekly' | 'monthly';
}
