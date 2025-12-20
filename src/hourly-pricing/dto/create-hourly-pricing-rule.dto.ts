import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsUUID,
  IsArray,
  ValidateNested,
  IsInt,
  IsEnum,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDateString,
  Min,
  Max,
  IsString,
} from 'class-validator';
import { HourlyBlockDto } from './hourly-block.dto';

export class CreateHourlyPricingRuleDto {
  @ApiProperty({
    description: 'Room type ID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @IsUUID()
  roomTypeId: string;

  @ApiProperty({
    description: 'Array of tiered hourly blocks',
    type: [HourlyBlockDto],
    example: [
      {
        blockName: 'First 3 hours',
        fromHour: 1,
        toHour: 3,
        ratePerHour: 100000,
      },
      {
        blockName: 'Hours 4-6',
        fromHour: 4,
        toHour: 6,
        ratePerHour: 80000,
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HourlyBlockDto)
  hourlyBlocks: HourlyBlockDto[];

  @ApiProperty({
    description: 'Minimum hours required for hourly booking',
    example: 3,
    minimum: 1,
    maximum: 24,
  })
  @IsInt()
  @Min(1)
  @Max(24)
  minHours: number;

  @ApiProperty({
    description: 'Maximum hours allowed before switching to overnight rate',
    example: 12,
    minimum: 1,
    maximum: 24,
  })
  @IsInt()
  @Min(1)
  @Max(24)
  maxHours: number;

  @ApiProperty({
    description:
      'Pricing strategy: TIERED (use hourlyBlocks), FLAT (fixed rate), HYBRID (blocks then flat)',
    enum: ['TIERED', 'FLAT', 'HYBRID'],
    example: 'TIERED',
  })
  @IsEnum(['TIERED', 'FLAT', 'HYBRID'])
  pricingStrategy: 'TIERED' | 'FLAT' | 'HYBRID';

  @ApiProperty({
    description: 'Fallback hourly rate if no blocks match or strategy is FLAT',
    required: false,
    example: 80000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  fallbackHourlyRate?: number;

  @ApiProperty({
    description: 'Enable occupancy, seasonal, and promotional adjustments',
    required: false,
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  enableDynamicAdjustments?: boolean;

  @ApiProperty({
    description: 'Start date (when this rule becomes valid)',
    required: false,
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @ApiProperty({
    description: 'End date (when this rule expires)',
    required: false,
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  validTo?: string;

  @ApiProperty({
    description: 'Rule description',
    required: false,
    example: 'Standard hourly pricing for Standard room type',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
