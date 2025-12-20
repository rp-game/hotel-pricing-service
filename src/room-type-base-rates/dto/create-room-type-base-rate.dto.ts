import { IsNumber, IsString, IsOptional, IsBoolean, Min } from 'class-validator';

export class CreateRoomTypeBaseRateDto {
  @IsNumber()
  @Min(0)
  baseRate: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  weekdayRate?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  weekendRate?: number;

  @IsBoolean()
  @IsOptional()
  useWeekdayWeekend?: boolean;

  @IsNumber()
  @IsOptional()
  @Min(0)
  hourlyRate?: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
