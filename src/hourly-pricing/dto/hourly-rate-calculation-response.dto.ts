import { ApiProperty } from '@nestjs/swagger';

export class BlockChargeDto {
  @ApiProperty({ example: 'First 3 hours' })
  blockName: string;

  @ApiProperty({ example: 3 })
  hours: number;

  @ApiProperty({ example: 100000 })
  ratePerHour: number;

  @ApiProperty({ example: 300000 })
  charge: number;
}

export class PeakPeriodBreakdownDto {
  @ApiProperty({ example: 'Business Hours' })
  name: string;

  @ApiProperty({ example: 1.2 })
  multiplier: number;

  @ApiProperty({ example: 60000 })
  adjustment: number;
}

export class DynamicAdjustmentsDto {
  @ApiProperty({ description: 'Occupancy-based adjustment' })
  occupancy: number;

  @ApiProperty({ description: 'Seasonal adjustment' })
  seasonal: number;

  @ApiProperty({ description: 'Promotion discount' })
  promotion: number;
}

export class BreakdownDto {
  @ApiProperty({ type: [BlockChargeDto] })
  blocks: BlockChargeDto[];

  @ApiProperty({ type: [PeakPeriodBreakdownDto] })
  peakPeriods: PeakPeriodBreakdownDto[];

  @ApiProperty({ required: false })
  dynamicAdjustments?: DynamicAdjustmentsDto;

  @ApiProperty({ example: 5 })
  hours: number;

  @ApiProperty({ example: 'VND' })
  currency: string;
}

export class HourlyRateCalculationResponseDto {
  @ApiProperty({
    description: 'Base amount before peak adjustments',
    example: 460000,
  })
  baseAmount: number;

  @ApiProperty({
    description: 'Adjustment from peak/off-peak periods',
    example: 92000,
  })
  peakAdjustment: number;

  @ApiProperty({ type: DynamicAdjustmentsDto })
  dynamicAdjustments: DynamicAdjustmentsDto;

  @ApiProperty({
    description: 'Total rate to charge',
    example: 607000,
  })
  totalRate: number;

  @ApiProperty({ type: BreakdownDto })
  breakdown: BreakdownDto;
}
