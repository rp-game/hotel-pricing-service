import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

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

  @ApiPropertyOptional({ description: 'Corporate client ID', example: 'CORP001' })
  @IsOptional()
  @IsString()
  corporateId?: string;

  @ApiPropertyOptional({ description: 'Loyalty member ID', example: '123e4567-e89b-12d3-a456-426614174003' })
  @IsOptional()
  @IsString()
  loyaltyId?: string;
}
