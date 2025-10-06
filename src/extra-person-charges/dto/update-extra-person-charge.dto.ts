import { IsNumber, IsString, IsOptional, IsBoolean, Min, Max } from 'class-validator';

export class UpdateExtraPersonChargeDto {
  @IsNumber()
  @IsOptional()
  @Min(1)
  standardOccupancy?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  maxOccupancy?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  extraAdultCharge?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  extraChildCharge?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(18)
  childMaxAge?: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
