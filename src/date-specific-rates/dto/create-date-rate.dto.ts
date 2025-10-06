import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsDateString, IsNumber, IsOptional, IsString, IsBoolean, Min, MaxLength } from 'class-validator';

export class CreateDateRateDto {
  @ApiProperty({ description: 'Tenant ID', example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '550e8400-e29b-41d4-a716-446655440002' })
  @IsUUID()
  hotelId: string;

  @ApiProperty({ description: 'Room Type ID', example: '550e8400-e29b-41d4-a716-446655440001' })
  @IsUUID()
  roomTypeId: string;

  @ApiProperty({ description: 'Specific date (YYYY-MM-DD)', example: '2025-12-25' })
  @IsDateString()
  date: string;

  @ApiProperty({ description: 'Rate for this specific date', example: 250, minimum: 0 })
  @IsNumber()
  @Min(0)
  rate: number;

  @ApiProperty({ description: 'Currency code', example: 'USD', required: false, default: 'USD' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiProperty({ description: 'Notes about this date (e.g., "Christmas Day")', example: 'Holiday premium pricing', required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ description: 'Is active', example: true, required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
