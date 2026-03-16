import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class GetPromotionsDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiPropertyOptional({ description: 'Hotel ID — omit for chain-level queries', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsOptional()
  @IsUUID()
  hotelId?: string;

  @ApiPropertyOptional({ description: 'Chain tenant ID — includes chain promotions in hotel view', example: '123e4567-e89b-12d3-a456-426614174099' })
  @IsOptional()
  @IsUUID()
  chainId?: string;

  @ApiPropertyOptional({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsOptional()
  @IsString()
  roomTypeId?: string;

  @ApiPropertyOptional({ description: 'Check-in date (YYYY-MM-DD)', example: '2025-06-10' })
  @IsOptional()
  @IsDateString()
  checkIn?: string;

  @ApiPropertyOptional({ description: 'Check-out date (YYYY-MM-DD)', example: '2025-06-15' })
  @IsOptional()
  @IsDateString()
  checkOut?: string;

  @ApiPropertyOptional({ description: 'Promotion code', example: 'SUMMER2025' })
  @IsOptional()
  @IsString()
  promoCode?: string;

  @ApiPropertyOptional({ description: 'Promotion status (active, inactive, upcoming)', example: 'active' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by active status', example: true })
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Filter by discount type (percentage, fixed, free-nights)', example: 'percentage' })
  @IsOptional()
  @IsString()
  discountType?: string;

  @ApiPropertyOptional({ description: 'Search term for promotion name or code', example: 'summer' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Page number for pagination', example: 1 })
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ description: 'Number of items per page', example: 10 })
  @IsOptional()
  limit?: number;
}
