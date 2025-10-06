import { IsString, IsNumber, IsOptional, IsBoolean, Min } from 'class-validator';

export class UpdateMealPlanRateDto {
  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  additionalCharge?: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
