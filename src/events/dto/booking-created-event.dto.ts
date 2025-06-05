import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsDateString, IsNotEmpty, IsNumber, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class BookingRoomDto {
  @ApiProperty({ description: 'Room type ID', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsString()
  @IsNotEmpty()
  roomTypeId: string;

  @ApiProperty({ description: 'Room type name', example: 'Standard Room' })
  @IsString()
  @IsNotEmpty()
  roomTypeName: string;

  @ApiProperty({ description: 'Number of rooms', example: 1 })
  @IsNumber()
  @IsNotEmpty()
  roomCount: number;

  @ApiProperty({ description: 'Rate per night', example: 100 })
  @IsNumber()
  @IsNotEmpty()
  ratePerNight: number;

  @ApiProperty({ description: 'Total rate for all nights', example: 300 })
  @IsNumber()
  @IsNotEmpty()
  totalRate: number;
}

export class BookingCreatedEventDto {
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

  @ApiProperty({ description: 'Booking ID', example: '123e4567-e89b-12d3-a456-426614174003' })
  @IsUUID()
  @IsNotEmpty()
  bookingId: string;

  @ApiProperty({ description: 'Check-in date', example: '2025-06-01' })
  @IsDateString()
  @IsNotEmpty()
  checkInDate: string;

  @ApiProperty({ description: 'Check-out date', example: '2025-06-04' })
  @IsDateString()
  @IsNotEmpty()
  checkOutDate: string;

  @ApiProperty({ description: 'Number of nights', example: 3 })
  @IsNumber()
  @IsNotEmpty()
  numberOfNights: number;

  @ApiProperty({ description: 'Number of guests', example: 2 })
  @IsNumber()
  @IsNotEmpty()
  numberOfGuests: number;

  @ApiProperty({ description: 'Distribution channel', example: 'direct' })
  @IsString()
  @IsNotEmpty()
  channel: string;

  @ApiProperty({ description: 'Booked rooms', type: [BookingRoomDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BookingRoomDto)
  rooms: BookingRoomDto[];

  @ApiProperty({ description: 'Promotion code (if any)', example: 'SUMMER2025', required: false })
  @IsString()
  promotionCode?: string;
}
