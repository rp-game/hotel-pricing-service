import { IsString, IsNumber, IsOptional, IsBoolean, IsDateString, Min } from 'class-validator';

export class UpdateLosDiscountDto {
  @IsNumber()
  @IsOptional()
  @Min(1)
  minNights?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  maxNights?: number;

  @IsString()
  @IsOptional()
  discountType?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  discountValue?: number;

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
