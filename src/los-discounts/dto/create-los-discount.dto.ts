import { IsUUID, IsString, IsNumber, IsOptional, IsBoolean, IsDateString, Min } from 'class-validator';

export class CreateLosDiscountDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsUUID()
  @IsOptional()
  roomTypeId?: string;

  @IsNumber()
  @Min(1)
  minNights: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  maxNights?: number;

  @IsString()
  discountType: string; // PERCENTAGE or FIXED

  @IsNumber()
  @Min(0)
  discountValue: number;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsDateString()
  @IsOptional()
  validFrom?: string;

  @IsDateString()
  @IsOptional()
  validTo?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
