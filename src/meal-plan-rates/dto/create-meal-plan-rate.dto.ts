import { IsUUID, IsString, IsNumber, IsOptional, IsBoolean, Min } from 'class-validator';

export class CreateMealPlanRateDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsUUID()
  roomTypeId: string;

  @IsString()
  mealPlanType: string; // RO, BB, HB, FB, AI

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  additionalCharge: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
