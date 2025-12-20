import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, IsNumber, IsOptional, IsBoolean, Min } from 'class-validator';

export class HourlyBlockDto {
  @ApiProperty({
    description: 'Block name (e.g., "First 3 hours", "Hours 4-6")',
    example: 'First 3 hours',
  })
  @IsString()
  blockName: string;

  @ApiProperty({
    description: 'Starting hour (1-based: 1 = first hour)',
    example: 1,
  })
  @IsInt()
  @Min(1)
  fromHour: number;

  @ApiProperty({
    description: 'Ending hour (inclusive: 3 = up to 3rd hour)',
    example: 3,
  })
  @IsInt()
  @Min(1)
  toHour: number;

  @ApiProperty({
    description: 'Rate per hour in this block',
    example: 100000,
  })
  @IsNumber()
  @Min(0)
  ratePerHour: number;

  @ApiProperty({
    description: 'If true, charge a flat amount for the entire block instead of per hour',
    required: false,
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isFlat?: boolean;

  @ApiProperty({
    description: 'Flat amount to charge for this block (only used if isFlat = true)',
    required: false,
    example: 150000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  flatAmount?: number;
}
