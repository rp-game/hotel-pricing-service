import { IsArray, ValidateNested, IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class RoomTypeBaseRateItem {
  @IsString()
  roomTypeId: string;

  @IsNumber()
  @Min(0)
  baseRate: number;

  @IsString()
  @IsOptional()
  currency?: string;
}

export class BulkUpsertRoomTypeBaseRatesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomTypeBaseRateItem)
  rates: RoomTypeBaseRateItem[];
}
