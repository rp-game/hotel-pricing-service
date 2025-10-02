import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsDateString, IsEnum } from 'class-validator';

export enum RateStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  DRAFT = 'DRAFT',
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

  @ApiProperty({ description: 'Rate Plan ID - Links this rate to a rate plan', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsString()
  ratePlanId: string;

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
}