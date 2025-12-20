import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsArray,
  IsInt,
  IsEnum,
  IsNumber,
  IsOptional,
  Matches,
  Min,
  Max,
} from 'class-validator';

export class CreatePeakPeriodDto {
  @ApiProperty({
    description: 'Peak period name',
    example: 'Business Hours (Mon-Fri 9AM-6PM)',
  })
  @IsString()
  periodName: string;

  @ApiProperty({
    description: 'Start time in HH:00 format',
    example: '09:00',
    pattern: '^([0-1][0-9]|2[0-3]):00$',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, {
    message: 'Start time must be in HH:00 format (e.g., 09:00, 18:00)',
  })
  startTime: string;

  @ApiProperty({
    description: 'End time in HH:00 format',
    example: '18:00',
    pattern: '^([0-1][0-9]|2[0-3]):00$',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, {
    message: 'End time must be in HH:00 format (e.g., 09:00, 18:00)',
  })
  endTime: string;

  @ApiProperty({
    description: 'Days of week (0=Sunday, 1=Monday, ..., 6=Saturday)',
    example: [1, 2, 3, 4, 5],
    isArray: true,
  })
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  daysOfWeek: number[];

  @ApiProperty({
    description: 'Adjustment type: PERCENTAGE (1.2 = 20% increase) or FIXED amount',
    enum: ['PERCENTAGE', 'FIXED'],
    example: 'PERCENTAGE',
  })
  @IsEnum(['PERCENTAGE', 'FIXED'])
  adjustmentType: 'PERCENTAGE' | 'FIXED';

  @ApiProperty({
    description:
      'Multiplier (for PERCENTAGE): 1.2 = 20% increase, 0.8 = 20% decrease. Or fixed amount (for FIXED type)',
    example: 1.2,
  })
  @IsNumber()
  multiplier: number;

  @ApiProperty({
    description: 'Fixed adjustment amount (only used if adjustmentType = FIXED)',
    required: false,
    example: 50000,
  })
  @IsOptional()
  @IsNumber()
  fixedAdjustment?: number;

  @ApiProperty({
    description: 'Priority for overlapping periods (higher = applied first)',
    required: false,
    example: 0,
  })
  @IsOptional()
  @IsInt()
  priority?: number;
}
