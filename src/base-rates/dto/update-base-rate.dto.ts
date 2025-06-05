import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateBaseRateDto {
  @ApiPropertyOptional({ description: 'Room type name', example: 'Standard Room' })
  @IsOptional()
  @IsString()
  roomTypeName?: string;

  @ApiPropertyOptional({ description: 'Base price', example: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  basePrice?: number;

  @ApiPropertyOptional({ description: 'Currency', example: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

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

  @ApiPropertyOptional({ description: 'Effective from date (YYYY-MM-DD)', example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional({ description: 'Effective to date (YYYY-MM-DD)', example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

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
