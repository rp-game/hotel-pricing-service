import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsDateString, IsEnum, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export enum RateStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  DRAFT = 'DRAFT',
}

export class ChannelOverrideDto {
  @ApiProperty({ description: 'Channel name', example: 'Booking.com' })
  @IsString()
  channelName: string;

  @ApiProperty({ description: 'Override price for this channel', example: 260 })
  @IsNumber()
  overridePrice: number;

  @ApiProperty({ description: 'Currency code', example: 'USD' })
  @IsString()
  currency: string;

  @ApiPropertyOptional({ description: 'Channel provider type', example: 'STAAH' })
  @IsOptional()
  @IsString()
  channelProvider?: string;
}

export class CreateRateDto {
  @ApiProperty({ description: 'Tenant ID' })
  @IsString()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID' })
  @IsString()
  hotelId: string;

  @ApiProperty({ description: 'Room Type ID' })
  @IsString()
  roomTypeId: string;


  @ApiProperty({ description: 'Base rate amount' })
  @IsNumber()
  baseRate: number;


  @ApiProperty({ description: 'Start date for the rate', example: '2024-01-01' })
  @IsDateString()
  dateFrom: string;

  @ApiProperty({ description: 'End date for the rate', example: '2024-12-31' })
  @IsDateString()
  dateTo: string;


  @ApiProperty({ description: 'Rate status', enum: RateStatus })
  @IsEnum(RateStatus)
  status: RateStatus;

  @ApiPropertyOptional({
    description: 'Channel-specific price overrides',
    type: [ChannelOverrideDto],
    example: [
      { channelName: 'Booking.com', overridePrice: 260, currency: 'USD', channelProvider: 'STAAH' },
      { channelName: 'Agoda', overridePrice: 240, currency: 'USD', channelProvider: 'STAAH' }
    ]
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChannelOverrideDto)
  channelOverrides?: ChannelOverrideDto[];

}