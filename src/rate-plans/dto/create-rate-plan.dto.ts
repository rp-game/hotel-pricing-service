import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, IsNumber, IsUUID } from 'class-validator';

export class CreateRatePlanDto {
  @ApiProperty({
    description: 'Tenant ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  tenantId: string;

  @ApiProperty({
    description: 'Hotel ID',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID()
  hotelId: string;

  @ApiProperty({
    description: 'Rate plan name',
    example: 'Best Available Rate',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Rate plan type',
    enum: ['BASE', 'DERIVED'],
    example: 'BASE',
  })
  @IsEnum(['BASE', 'DERIVED'])
  type: 'BASE' | 'DERIVED';

  @ApiPropertyOptional({
    description: 'Parent rate plan ID (required for DERIVED types)',
    example: '123e4567-e89b-12d3-a456-426614174002',
  })
  @IsOptional()
  @IsUUID()
  parentRatePlanId?: string;

  @ApiPropertyOptional({
    description: 'How to calculate derived price from parent',
    enum: ['PERCENTAGE', 'AMOUNT'],
    example: 'PERCENTAGE',
  })
  @IsOptional()
  @IsEnum(['PERCENTAGE', 'AMOUNT'])
  derivationType?: 'PERCENTAGE' | 'AMOUNT';

  @ApiPropertyOptional({
    description: 'Derivation value: For PERCENTAGE: 4 = +4%, -10 = -10%. For AMOUNT: 10 = +$10, -10 = -$10',
    example: 4,
  })
  @IsOptional()
  @IsNumber()
  derivationValue?: number;

  @ApiPropertyOptional({
    description: 'Optional description of the rate plan',
    example: 'Standard rate plan for all channels',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
