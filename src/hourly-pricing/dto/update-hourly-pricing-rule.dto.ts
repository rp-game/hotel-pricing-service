import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  ValidateNested,
  IsInt,
  IsEnum,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDateString,
  IsString,
  Min,
  Max,
} from 'class-validator';
import { HourlyBlockDto } from './hourly-block.dto';

export class UpdateHourlyPricingRuleDto {
  @ApiProperty({
    description: 'Array of tiered hourly blocks',
    type: [HourlyBlockDto],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HourlyBlockDto)
  hourlyBlocks?: HourlyBlockDto[];

  @ApiProperty({
    description: 'Minimum hours required for hourly booking',
    required: false,
    minimum: 1,
    maximum: 24,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  minHours?: number;

  @ApiProperty({
    description: 'Maximum hours allowed before switching to overnight rate',
    required: false,
    minimum: 1,
    maximum: 24,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  maxHours?: number;

  @ApiProperty({
    description: 'Pricing strategy',
    enum: ['TIERED', 'FLAT', 'HYBRID'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['TIERED', 'FLAT', 'HYBRID'])
  pricingStrategy?: 'TIERED' | 'FLAT' | 'HYBRID';

  @ApiProperty({
    description: 'Fallback hourly rate',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  fallbackHourlyRate?: number;

  @ApiProperty({
    description: 'Enable dynamic adjustments',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  enableDynamicAdjustments?: boolean;

  @ApiProperty({
    description: 'Start date',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @ApiProperty({
    description: 'End date',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  validTo?: string;

  @ApiProperty({
    description: 'Whether rule is active',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    description: 'Rule description',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;
}
