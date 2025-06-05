import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class ValidatePromotionDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Promotion code', example: 'SUMMER2025' })
  @IsString()
  @IsNotEmpty()
  promoCode: string;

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

  @ApiProperty({ description: 'Amount to apply promotion to', example: 500 })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiPropertyOptional({ description: 'Number of guests', example: 2 })
  @IsOptional()
  @IsNumber()
  guests?: number;

  @ApiPropertyOptional({ description: 'Customer ID', example: '123e4567-e89b-12d3-a456-426614174003' })
  @IsOptional()
  @IsString()
  customerId?: string;
}
