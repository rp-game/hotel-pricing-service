import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
class OccupancyRule {
  @ApiProperty({ description: 'Minimum occupancy percentage', example: 0 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsNotEmpty()
  minOccupancyPercentage: number;

  @ApiProperty({ description: 'Maximum occupancy percentage', example: 30 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsNotEmpty()
  maxOccupancyPercentage: number;

  @ApiProperty({ description: 'Adjustment type', enum: RateAdjustmentType, example: RateAdjustmentType.PERCENTAGE })
  @IsEnum(RateAdjustmentType)
  @IsNotEmpty()
  adjustmentType: RateAdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage or fixed amount)', example: -10 })
  @IsNumber()
  @IsNotEmpty()
  adjustmentValue: number;
}

class LastMinuteRule {
  @ApiProperty({ description: 'Days before arrival', example: 3 })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  daysBeforeArrival: number;

  @ApiProperty({ description: 'Adjustment type', enum: RateAdjustmentType, example: RateAdjustmentType.PERCENTAGE })
  @IsEnum(RateAdjustmentType)
  @IsNotEmpty()
  adjustmentType: RateAdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage or fixed amount)', example: -15 })
  @IsNumber()
  @IsNotEmpty()
  adjustmentValue: number;
}

class AdvanceBookingRule {
  @ApiProperty({ description: 'Days before arrival', example: 60 })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  daysBeforeArrival: number;

  @ApiProperty({ description: 'Adjustment type', enum: RateAdjustmentType, example: RateAdjustmentType.PERCENTAGE })
  @IsEnum(RateAdjustmentType)
  @IsNotEmpty()
  adjustmentType: RateAdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage or fixed amount)', example: -10 })
  @IsNumber()
  @IsNotEmpty()
  adjustmentValue: number;
}

class RoomTypeDynamicPricingRule {
  @ApiProperty({ description: 'Room type ID', example: 'standard' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Occupancy-based pricing rules', type: [OccupancyRule] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OccupancyRule)
  occupancyRules: OccupancyRule[];

  @ApiPropertyOptional({ description: 'Last-minute pricing rule', type: LastMinuteRule })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => LastMinuteRule)
  lastMinuteRules?: LastMinuteRule;

  @ApiPropertyOptional({ description: 'Advance booking pricing rules', type: [AdvanceBookingRule] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdvanceBookingRule)
  advanceBookingRules?: AdvanceBookingRule[];
}

export class SetDynamicPricingRulesDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Dynamic pricing rules by room type', type: [RoomTypeDynamicPricingRule] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomTypeDynamicPricingRule)
  dynamicPricingRules: RoomTypeDynamicPricingRule[];

  @ApiPropertyOptional({ description: 'Enable automatic price adjustments', example: true })
  @IsOptional()
  enableAutomaticAdjustments?: boolean;

  @ApiPropertyOptional({ description: 'Maximum allowed price increase percentage', example: 50 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  maxPriceIncreasePercentage?: number;

  @ApiPropertyOptional({ description: 'Maximum allowed price decrease percentage', example: 30 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  maxPriceDecreasePercentage?: number;
}
