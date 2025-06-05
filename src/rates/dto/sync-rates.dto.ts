import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SyncRatesDto {
  @ApiProperty({ description: 'Tenant ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID', example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsNotEmpty()
  hotelId: string;

  @ApiPropertyOptional({ description: 'List of channels to sync with', example: ['booking.com', 'expedia', 'agoda'] })
  @IsOptional()
  @IsArray()
  channels?: string[];

  @ApiPropertyOptional({ description: 'Room type ID to sync (if not provided, sync all)', example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsOptional()
  @IsString()
  roomTypeId?: string;

  @ApiPropertyOptional({ description: 'Force full sync instead of incremental', example: false })
  @IsOptional()
  forceFull?: boolean;
}
