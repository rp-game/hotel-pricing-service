import { IsUUID, IsNumber, IsString, IsOptional, IsBoolean, Min, Max } from 'class-validator';

export class CreateExtraPersonChargeDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsUUID()
  roomTypeId: string;

  @IsNumber()
  @Min(1)
  standardOccupancy: number;

  @IsNumber()
  @Min(1)
  maxOccupancy: number;

  @IsNumber()
  @Min(0)
  extraAdultCharge: number;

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
