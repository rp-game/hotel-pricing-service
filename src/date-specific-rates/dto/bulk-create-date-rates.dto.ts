import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsArray, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';

class DateRateEntry {
  @ApiProperty({ description: 'Specific date (YYYY-MM-DD)', example: '2025-12-25' })
  date: string;

  @ApiProperty({ description: 'Rate for this date', example: 250 })
  rate: number;

  @ApiProperty({ description: 'Notes', example: 'Christmas Day', required: false })
  notes?: string;
}

export class BulkCreateDateRatesDto {
  @ApiProperty({ description: 'Tenant ID', example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '550e8400-e29b-41d4-a716-446655440002' })
  @IsUUID()
  hotelId: string;

  @ApiProperty({ description: 'Room Type ID', example: '550e8400-e29b-41d4-a716-446655440001' })
  @IsUUID()
  roomTypeId: string;

  @ApiProperty({
    description: 'Array of date-specific rates to create',
    type: [DateRateEntry],
    example: [
      { date: '2025-12-24', rate: 220, notes: 'Christmas Eve' },
      { date: '2025-12-25', rate: 250, notes: 'Christmas Day' },
      { date: '2025-12-31', rate: 300, notes: "New Year's Eve" },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DateRateEntry)
  rates: DateRateEntry[];

  @ApiProperty({ description: 'Currency code', example: 'USD', required: false, default: 'USD' })
  currency?: string;
}
