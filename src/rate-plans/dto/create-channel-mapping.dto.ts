import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateChannelMappingDto {
  @ApiProperty({
    description: 'Channel provider type',
    example: 'STAAH',
  })
  @IsString()
  channelProvider: string;

  @ApiProperty({
    description: 'Channel name (OTA)',
    example: 'Booking.com',
  })
  @IsString()
  channelName: string;

  @ApiPropertyOptional({
    description: 'External rate plan ID in the channel manager or OTA system',
    example: 'STAAH194181',
  })
  @IsOptional()
  @IsString()
  externalRateId?: string;
}
