import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsArray,
  IsInt,
  IsEnum,
  IsNumber,
  IsOptional,
  IsBoolean,
  Matches,
  Min,
  Max,
} from 'class-validator';

export class UpdatePeakPeriodDto {
  @ApiProperty({
    description: 'Peak period name',
    required: false,
  })
  @IsOptional()
  @IsString()
  periodName?: string;

  @ApiProperty({
    description: 'Start time in HH:00 format',
    required: false,
    pattern: '^([0-1][0-9]|2[0-3]):00$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, {
    message: 'Start time must be in HH:00 format',
  })
  startTime?: string;

  @ApiProperty({
    description: 'End time in HH:00 format',
    required: false,
    pattern: '^([0-1][0-9]|2[0-3]):00$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, {
    message: 'End time must be in HH:00 format',
  })
  endTime?: string;

  @ApiProperty({
    description: 'Days of week',
    required: false,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  daysOfWeek?: number[];

  @ApiProperty({
    description: 'Adjustment type',
    enum: ['PERCENTAGE', 'FIXED'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['PERCENTAGE', 'FIXED'])
  adjustmentType?: 'PERCENTAGE' | 'FIXED';

  @ApiProperty({
    description: 'Multiplier or fixed amount',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  multiplier?: number;

  @ApiProperty({
    description: 'Fixed adjustment amount',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  fixedAdjustment?: number;

  @ApiProperty({
    description: 'Whether period is active',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    description: 'Priority',
    required: false,
  })
  @IsOptional()
  @IsInt()
  priority?: number;
}
