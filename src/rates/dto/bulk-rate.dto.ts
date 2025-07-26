import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsArray, IsEnum } from 'class-validator';
import { RateStatus } from './create-rate.dto';

interface SimplifiedRateDto {
  roomTypeId: string;
  baseRate: number;
  dateFrom: string;
  dateTo: string;
  status: RateStatus;
}

export enum AdjustmentType {
  PERCENTAGE = 'percentage',
  AMOUNT = 'amount',
  SET = 'set',
}

export class BulkRateDto {
  @ApiProperty({ description: 'Tenant ID' })
  @IsString()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID' })
  @IsString()
  hotelId: string;

  @ApiProperty({ description: 'Array of rate IDs to update (for bulk update)', required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  rateIds?: string[];

  @ApiProperty({ description: 'Array of rates to create (for bulk create)', required: false })
  @IsArray()
  @IsOptional()
  rates?: SimplifiedRateDto[];

  @ApiProperty({ description: 'Adjustment type for bulk update', enum: AdjustmentType, required: false })
  @IsEnum(AdjustmentType)
  @IsOptional()
  adjustmentType?: AdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage, amount, or fixed price)', required: false })
  @IsNumber()
  @IsOptional()
  adjustmentValue?: number;

  @ApiProperty({ description: 'New status for bulk update', enum: RateStatus, required: false })
  @IsEnum(RateStatus)
  @IsOptional()
  updateStatus?: RateStatus;

  @ApiProperty({ description: 'User ID performing the bulk operation' })
  @IsString()
  @IsOptional()
  modifiedBy?: string;
}