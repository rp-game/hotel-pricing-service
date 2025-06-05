import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateBaseRateDto {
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

  @ApiProperty({ description: 'Room type name', example: 'Standard Room' })
  @IsString()
  @IsNotEmpty()
  roomTypeName: string;

  @ApiProperty({ description: 'Base price', example: 100 })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  basePrice: number;

  @ApiProperty({ description: 'Currency', example: 'USD' })
  @IsString()
  @IsNotEmpty()
  currency: string;

  @ApiPropertyOptional({ description: 'Extra person fee', example: 20 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  extraPersonFee?: number;

  @ApiPropertyOptional({ description: 'Maximum occupancy', example: 2 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxOccupancy?: number;

  @ApiProperty({ description: 'Effective from date (YYYY-MM-DD)', example: '2025-01-01' })
  @IsDateString()
  @IsNotEmpty()
  effectiveFrom: string;

  @ApiProperty({ description: 'Effective to date (YYYY-MM-DD)', example: '2025-12-31' })
  @IsDateString()
  @IsNotEmpty()
  effectiveTo: string;

  @ApiPropertyOptional({ description: 'Day of week pricing', type: 'object', example: {
    monday: 100,
    tuesday: 100,
    wednesday: 100,
    thursday: 120,
    friday: 150,
    saturday: 150,
    sunday: 120
  }})
  @IsOptional()
  dayOfWeekPricing?: Record<string, number>;
}
