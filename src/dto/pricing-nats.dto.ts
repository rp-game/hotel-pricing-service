import { IsString, IsUUID, IsOptional, IsNumber, IsDateString, IsBoolean, IsObject, IsArray, Min, IsEnum, Matches, ValidateIf } from 'class-validator';

enum BookingType {
  OVERNIGHT = 'OVERNIGHT',
  HOURLY = 'HOURLY',
}

// Request DTOs
export class GetRatesRequestDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsOptional()
  @IsString()
  roomTypeId?: string;

  @IsOptional()
  @IsDateString()
  checkIn?: string;

  @IsOptional()
  @IsDateString()
  checkOut?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  guests?: number;

  @IsOptional()
  @IsString()
  channel?: string;

  @IsOptional()
  @IsString()
  rateType?: string;

  @IsOptional()
  @IsBoolean()
  includePromotions?: boolean;

  @IsOptional()
  @IsNumber()
  page?: number;

  @IsOptional()
  @IsNumber()
  limit?: number;
}

export class CalculateRateRequestDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsString()
  roomTypeId: string;

  @IsDateString()
  checkIn: string;

  @IsDateString()
  checkOut: string;

  @IsNumber()
  @Min(1)
  guests: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  childCount?: number;

  @IsOptional()
  @IsEnum(BookingType)
  bookingType?: BookingType; // OVERNIGHT or HOURLY

  @ValidateIf((o) => o.bookingType === BookingType.HOURLY)
  @IsOptional()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/)
  startTime?: string; // HH:00 format for hourly bookings

  @ValidateIf((o) => o.bookingType === BookingType.HOURLY)
  @IsOptional()
  @Matches(/^([0-1][0-9]|2[0-3]):00$/)
  endTime?: string; // HH:00 format for hourly bookings

  @IsOptional()
  @IsString()
  channel?: string;

  @IsOptional()
  @IsString()
  promoCode?: string;

  @IsOptional()
  @IsString()
  corporateId?: string;

  @IsOptional()
  @IsString()
  loyaltyId?: string;

  @IsOptional()
  @IsString()
  customerType?: string;

  @IsOptional()
  @IsBoolean()
  includeExtras?: boolean;
}

export class UpdateRateRequestDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsUUID()
  rateId: string;

  @IsOptional()
  @IsUUID()
  ratePlanId?: string;

  @IsOptional()
  @IsNumber()
  baseRate?: number;

  @IsOptional()
  @IsString()
  rateName?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsObject()
  rateModifiers?: any;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SyncRatesRequestDto {
  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  roomTypeIds?: string[];

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsBoolean()
  forceSync?: boolean;
}

export class GetRateByIdRequestDto {
  @IsString()
  id: string;

  @IsUUID()
  tenantId: string;
}

export class CreateRateRequestDto {
  @IsString()
  rateName: string;

  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsUUID()
  roomTypeId: string;

  @IsOptional()
  @IsUUID()
  ratePlanId?: string;

  @IsNumber()
  baseRate: number;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsString()
  rateType?: string;

  @IsOptional()
  @IsObject()
  rateModifiers?: any;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateRateByIdRequestDto {
  @IsString()
  id: string;

  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;

  @IsOptional()
  @IsUUID()
  ratePlanId?: string;

  @IsOptional()
  @IsString()
  rateName?: string;

  @IsOptional()
  @IsNumber()
  baseRate?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  rateType?: string;

  @IsOptional()
  @IsObject()
  rateModifiers?: any;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DeleteRateRequestDto {
  @IsString()
  id: string;

  @IsUUID()
  tenantId: string;
}

// Response DTOs
export class RateResponseDto {
  success: boolean;
  message: string;
  updatedRates: Array<{
    id: string;
    roomTypeId: string;
    baseRate: number;
    effectiveFrom: string;
    effectiveTo: string;
    updatedAt?: string;
    createdAt?: string;
  }>;
}

export class RateCalculationResponseDto {
  tenantId: string;
  hotelId: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number; // For backward compatibility
  units: number; // New: nights for OVERNIGHT, hours for HOURLY
  baseRate: number;
  calculatedRate: number;
  currency: string;
  breakdown: {
    baseAmount: number;
    seasonalAdjustment: number;
    occupancyAdjustment: number;
    lengthOfStayDiscount: number;
    promotionDiscount: number;
    yieldAdjustment: number;
    advanceBookingDiscount: number;
    lastMinuteDiscount: number;
    taxes: number;
  };
  adjustmentDetails: string[];
}

export class RatesListResponseDto {
  tenantId: string;
  hotelId: string;
  roomTypes: Array<{
    roomTypeId: string;
    name: any;
    baseRate: number;
    currentRate: number;
    currency: any;
    availableRooms: any;
    rateDetails: {
      weekdayRate: number;
      weekendRate: number;
      extraPersonCharge: number;
    };
  }>;
}

export class SyncRatesResponseDto {
  success: boolean;
  message: string;
  syncedChannels: string[];
  syncTimestamp: string;
  details: {
    successCount: number;
    failureCount: number;
    errors: string[];
    results?: any[];
    totalRates?: number;
  };
}

export class BaseRateResponseDto {
  id: string;
  tenantId: string;
  hotelId: string;
  roomTypeId: string;
  basePrice: number;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class CreateRateResponseDto {
  success: boolean;
  message: string;
  rate: BaseRateResponseDto;
}