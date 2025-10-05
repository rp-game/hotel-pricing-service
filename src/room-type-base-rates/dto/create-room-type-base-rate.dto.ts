import { IsNumber, IsString, IsOptional, IsBoolean, Min } from 'class-validator';

export class CreateRoomTypeBaseRateDto {
  @IsNumber()
  @Min(0)
  baseRate: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
