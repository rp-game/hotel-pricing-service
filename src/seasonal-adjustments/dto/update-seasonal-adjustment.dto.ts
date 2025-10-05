import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsDateString, IsEnum, IsNumber, IsOptional, IsBoolean, Min, Max, MaxLength } from 'class-validator';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';

export class UpdateSeasonalAdjustmentDto {
  @ApiProperty({ description: 'Season name', example: 'Summer 2025', maxLength: 100, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  seasonName?: string;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)', example: '2025-06-01', required: false })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)', example: '2025-08-31', required: false })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({
    description: 'Adjustment type',
    enum: RateAdjustmentType,
    example: 'PERCENTAGE',
    required: false
  })
  @IsOptional()
  @IsEnum(RateAdjustmentType)
  adjustmentType?: RateAdjustmentType;

  @ApiProperty({
    description: 'Adjustment value (percentage or fixed amount)',
    example: 20,
    minimum: -100,
    maximum: 1000,
    required: false
  })
  @IsOptional()
  @IsNumber()
  @Min(-100)
  @Max(1000)
  adjustmentValue?: number;

  @ApiProperty({ description: 'Description', example: 'Peak summer season pricing', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Is active', example: true, required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
