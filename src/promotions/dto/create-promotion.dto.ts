import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';

export class CreatePromotionDto {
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
  code: string;

  @ApiProperty({ description: 'Promotion name', example: 'Summer Special' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Promotion description', example: '20% off on all bookings for summer 2025' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ description: 'Discount type', enum: RateAdjustmentType, example: RateAdjustmentType.PERCENTAGE })
  @IsEnum(RateAdjustmentType)
  @IsNotEmpty()
  discountType: RateAdjustmentType;

  @ApiProperty({ description: 'Discount value (percentage or fixed amount)', example: 20 })
  @IsNumber()
  @IsNotEmpty()
  discountValue: number;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)', example: '2025-08-31' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiPropertyOptional({ description: 'Minimum stay in nights', example: 2 })
  @IsOptional()
  @IsNumber()
  minimumStay?: number;

  @ApiPropertyOptional({ description: 'Maximum stay in nights', example: 14 })
  @IsOptional()
  @IsNumber()
  maximumStay?: number;

  @ApiPropertyOptional({ description: 'Minimum booking amount', example: 500 })
  @IsOptional()
  @IsNumber()
  minAmount?: number;

  @ApiPropertyOptional({ description: 'Minimum days in advance for booking', example: 30 })
  @IsOptional()
  @IsNumber()
  minimumAdvanceBookingDays?: number;

  @ApiPropertyOptional({ description: 'Maximum days in advance for booking', example: 365 })
  @IsOptional()
  @IsNumber()
  maximumAdvanceBookingDays?: number;

  @ApiPropertyOptional({ description: 'Applicable room types (use "all" for all types)', example: ['standard', 'deluxe'] })
  @IsOptional()
  @IsArray()
  applicableRoomTypes?: string[];

  @ApiPropertyOptional({ description: 'Maximum usage count', example: 100 })
  @IsOptional()
  @IsNumber()
  usageLimit?: number;

  @ApiPropertyOptional({ description: 'Maximum usage per customer', example: 1 })
  @IsOptional()
  @IsNumber()
  maxUsagePerCustomer?: number;
}
