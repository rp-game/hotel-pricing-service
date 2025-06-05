import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class OccupancyDataItem {
  @ApiProperty({ description: 'Date (YYYY-MM-DD)', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  date: string;

  @ApiProperty({ description: 'Room type ID', example: 'standard' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Total rooms of this type', example: 20 })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  totalRooms: number;

  @ApiProperty({ description: 'Occupied rooms', example: 15 })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  occupiedRooms: number;

  @ApiPropertyOptional({ description: 'Reserved rooms (not yet occupied)', example: 3 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reservedRooms?: number;

  @ApiPropertyOptional({ description: 'Available rooms', example: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  availableRooms?: number;

  @ApiPropertyOptional({ description: 'Occupancy percentage', example: 75 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  occupancyPercentage?: number;
}

export class UpdateOccupancyDataDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Occupancy data items', type: [OccupancyDataItem] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OccupancyDataItem)
  occupancyData: OccupancyDataItem[];

  @ApiPropertyOptional({ description: 'Update dynamic pricing automatically', example: true })
  @IsOptional()
  updateDynamicPricing?: boolean;

  @ApiPropertyOptional({ description: 'Source of the data', example: 'PMS' })
  @IsOptional()
  @IsString()
  dataSource?: string;
}
