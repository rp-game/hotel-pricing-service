import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsString, IsUUID } from 'class-validator';

export class BookingCancelledEventDto {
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

  @ApiProperty({ description: 'Cancellation reason', example: 'Customer request', required: false })
  @IsString()
  cancellationReason?: string;

  @ApiProperty({ description: 'Room types affected', example: ['standard', 'deluxe'] })
  roomTypeIds: string[];
}
