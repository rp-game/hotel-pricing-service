import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';

export enum AdjustmentType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

class RoomTypeRateAdjustment {
  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Adjustment type', enum: RateAdjustmentType, example: RateAdjustmentType.PERCENTAGE })
  @IsEnum(RateAdjustmentType)
  @IsNotEmpty()
  adjustmentType: RateAdjustmentType;

  @ApiProperty({ description: 'Adjustment value (percentage or fixed amount)', example: 5 })
  @IsNumber()
  @IsNotEmpty()
  adjustmentValue: number;
}

export class SetChannelRateDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Channel ID', example: 'booking.com' })
  @IsString()
  @IsNotEmpty()
  channelId: string;

  @ApiProperty({ description: 'Channel name', example: 'Booking.com' })
  @IsString()
  @IsNotEmpty()
  channelName: string;

  @ApiProperty({ description: 'Room type rate adjustments', type: [RoomTypeRateAdjustment] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomTypeRateAdjustment)
  roomTypeRates: RoomTypeRateAdjustment[];

  @ApiPropertyOptional({ description: 'Rate parity enabled', example: true })
  @IsOptional()
  rateParity?: boolean;

  @ApiPropertyOptional({ description: 'Auto-sync enabled', example: true })
  @IsOptional()
  autoSync?: boolean;
}
