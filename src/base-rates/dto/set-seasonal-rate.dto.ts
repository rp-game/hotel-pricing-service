import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export enum AdjustmentType {
  PERCENTAGE = 'percentage',
  FIXED = 'fixed',
}

class RoomTypeRateAdjustment {
  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Adjustment type', enum: AdjustmentType, example: 'percentage' })
  @IsEnum(AdjustmentType)
  @IsNotEmpty()
  adjustmentType: AdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage or fixed amount)', example: 20 })
  @IsNumber()
  @IsNotEmpty()
  adjustmentValue: number;
}

export class SetSeasonalRateDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Season name', example: 'Summer 2025' })
  @IsString()
  @IsNotEmpty()
  seasonName: string;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)', example: '2025-08-31' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiProperty({ description: 'Room type rate adjustments', type: [RoomTypeRateAdjustment] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomTypeRateAdjustment)
  roomTypeRates: RoomTypeRateAdjustment[];

  @ApiPropertyOptional({ description: 'Day of week overrides', type: 'object', example: {
    friday: { adjustmentType: 'percentage', adjustmentValue: 10 },
    saturday: { adjustmentType: 'percentage', adjustmentValue: 10 }
  }})
  @IsOptional()
  dayOfWeekOverrides?: Record<string, { adjustmentType: string; adjustmentValue: number }>;
}
