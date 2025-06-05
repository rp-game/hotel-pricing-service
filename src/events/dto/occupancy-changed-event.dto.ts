import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsDateString, IsNotEmpty, IsNumber, IsString, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class RoomTypeOccupancyDto {
  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Room type name', example: 'Standard Room' })
  @IsString()
  @IsNotEmpty()
  roomTypeName: string;

  @ApiProperty({ description: 'Total rooms', example: 20 })
  @IsNumber()
  @IsNotEmpty()
  totalRooms: number;

  @ApiProperty({ description: 'Occupied rooms', example: 15 })
  @IsNumber()
  @IsNotEmpty()
  occupiedRooms: number;

  @ApiProperty({ description: 'Occupancy percentage', example: 75 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsNotEmpty()
  occupancyPercentage: number;
}

class DateOccupancyDto {
  @ApiProperty({ description: 'Date', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  date: string;

  @ApiProperty({ description: 'Room type occupancies', type: [RoomTypeOccupancyDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomTypeOccupancyDto)
  roomTypes: RoomTypeOccupancyDto[];

  @ApiProperty({ description: 'Overall occupancy percentage', example: 75 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsNotEmpty()
  overallOccupancyPercentage: number;
}

export class OccupancyChangedEventDto {
  @ApiProperty({ description: 'Event ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  eventId: string;

  @ApiProperty({ description: 'Timestamp', example: '2025-06-01T12:00:00Z' })
  @IsDateString()
  @IsNotEmpty()
  timestamp: string;

  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Start date', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'End date', example: '2025-06-30' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiProperty({ description: 'Occupancy by date', type: [DateOccupancyDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DateOccupancyDto)
  occupancy: DateOccupancyDto[];

  @ApiProperty({ description: 'Change reason', example: 'New bookings', required: false })
  @IsString()
  changeReason?: string;
}
