import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateRateDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Rate Plan ID - Links this rate to a rate plan', example: '123e4567-e89b-12d3-a456-426614174003' })
  @IsUUID()
  @IsNotEmpty()
  ratePlanId: string;

  @ApiProperty({ description: 'Base rate amount', example: 100 })
  @IsNumber()
  @IsNotEmpty()
  baseRate: number;

  @ApiProperty({ description: 'Currency code', example: 'USD' })
  @IsString()
  @IsNotEmpty()
  currency: string;

  @ApiPropertyOptional({ description: 'Effective from date (YYYY-MM-DD)', example: '2025-06-01' })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional({ description: 'Effective to date (YYYY-MM-DD)', example: '2025-08-31' })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional({ description: 'Rate for weekdays', example: 100 })
  @IsOptional()
  @IsNumber()
  weekdayRate?: number;

  @ApiPropertyOptional({ description: 'Rate for weekends', example: 120 })
  @IsOptional()
  @IsNumber()
  weekendRate?: number;

  @ApiPropertyOptional({ description: 'Extra person charge', example: 20 })
  @IsOptional()
  @IsNumber()
  extraPersonCharge?: number;

  @ApiPropertyOptional({ description: 'Distribution channel (direct, ota, corporate)', example: 'direct' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ description: 'Season type (regular, high, peak, low)', example: 'high' })
  @IsOptional()
  @IsString()
  seasonType?: string;
}
