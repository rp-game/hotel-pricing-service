import { IsString, IsNumber, IsOptional, IsBoolean, IsEnum, Min } from 'class-validator';

export enum MarkupType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

export class UpdateChannelPricingConfigDto {
  @IsEnum(MarkupType)
  @IsOptional()
  markupType?: MarkupType;

  @IsNumber()
  @IsOptional()
  markupValue?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  minRate?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  maxRate?: number;

  @IsBoolean()
  @IsOptional()
  commissionIncluded?: boolean;
}
