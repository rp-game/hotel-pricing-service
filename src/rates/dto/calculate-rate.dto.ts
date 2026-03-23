import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, IsEnum, Matches, ValidateIf } from 'class-validator';

export class CalculateRateDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Check-in date (YYYY-MM-DD)', example: '2025-06-10' })
  @IsDateString()
  @IsNotEmpty()
  checkIn: string;

  @ApiProperty({ description: 'Check-out date (YYYY-MM-DD)', example: '2025-06-15' })
  @IsDateString()
  @IsNotEmpty()
  checkOut: string;

  @ApiProperty({ description: 'Number of guests', example: 2 })
  @IsNumber()
  @IsNotEmpty()
  guests: number;

  @ApiPropertyOptional({ description: 'Distribution channel (direct, ota, corporate)', example: 'direct' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ description: 'Promotion code', example: 'SUMMER2025' })
  @IsOptional()
  @IsString()
  promoCode?: string;

  @ApiPropertyOptional({ description: 'Pre-validated promotion ID — skips auto-find, uses this specific promotion' })
  @IsOptional()
  @IsUUID()
  promotionId?: string;

  @ApiPropertyOptional({ description: 'Corporate client ID', example: 'CORP001' })
  @IsOptional()
  @IsString()
  corporateId?: string;

  @ApiPropertyOptional({ description: 'Loyalty member ID', example: '123e4567-e89b-12d3-a456-426614174003' })
  @IsOptional()
  @IsString()
  loyaltyId?: string;

  @ApiPropertyOptional({ description: 'Booking type (OVERNIGHT for nights, HOURLY for hours)', enum: ['OVERNIGHT', 'HOURLY'], example: 'OVERNIGHT' })
  @IsOptional()
  @IsEnum(['OVERNIGHT', 'HOURLY'])
  bookingType?: string;

  @ApiPropertyOptional({ description: 'Start time for hourly bookings (HH:00 format)', example: '09:00' })
  @IsOptional()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, { message: 'Start time must be in HH:00 format' })
  @ValidateIf((o) => o.bookingType === 'HOURLY')
  startTime?: string;

  @ApiPropertyOptional({ description: 'End time for hourly bookings (HH:00 format)', example: '14:00' })
  @IsOptional()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/, { message: 'End time must be in HH:00 format' })
  @ValidateIf((o) => o.bookingType === 'HOURLY')
  endTime?: string;

  @ApiPropertyOptional({ description: 'Hotel tax configuration (passed by caller)', example: { vatRate: 8, serviceChargeRate: 5 } })
  @IsOptional()
  taxConfiguration?: {
    vatRate: number;
    serviceChargeRate: number;
  };

  @ApiPropertyOptional({ description: 'Rate plan ID — if provided, applies derivation in pipeline' })
  @IsOptional()
  @IsUUID()
  ratePlanId?: string;

  @ApiPropertyOptional({ description: 'Booking source (WALK_IN, WEBSITE, OTA, CORPORATE, TRAVEL_AGENT, DIRECT)' })
  @IsOptional()
  @IsString()
  source?: string;
}
