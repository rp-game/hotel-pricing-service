/**
 * Type converters to map service entities to NATS contract types
 * Handles: Date → ISO string, field mapping, structure alignment
 */
import { Rate } from '@hotel/contracts/pricing';
import { ChannelRateMappingResponse } from '@hotel/contracts/pricing/nats';

/**
 * Convert Date to ISO string format (YYYY-MM-DD)
 */
export function dateToISOString(date: Date | string | null | undefined): string | undefined {
  if (!date) return undefined;
  if (typeof date === 'string') return date;
  return date.toISOString().split('T')[0];
}

/**
 * Convert Date to ISO datetime string format (YYYY-MM-DDTHH:mm:ss.sssZ)
 */
export function dateToISO8601(date: Date | string | null | undefined): string | undefined {
  if (!date) return undefined;
  if (typeof date === 'string') return date;
  return date.toISOString();
}

/**
 * Convert entity with Date fields to contract type with ISO strings
 * Recursively handles Date conversion in objects and arrays
 */
export function convertDatesToISO<T extends Record<string, any>>(entity: T, dateFields?: (keyof T)[]): any {
  if (!entity) return entity;

  const converted = { ...entity };

  // If specific fields specified, convert only those
  if (dateFields && Array.isArray(dateFields)) {
    dateFields.forEach((field) => {
      if (field in converted && converted[field] != null && typeof converted[field] === 'object' && 'toISOString' in converted[field]) {
        (converted[field] as any) = dateToISO8601(converted[field] as any);
      }
    });
  } else {
    // Auto-detect Date fields by checking for common patterns
    const dateFieldPatterns = ['createdAt', 'updatedAt', 'deletedAt', 'date', 'startDate', 'endDate', 'validFrom', 'validTo'];
    dateFieldPatterns.forEach((pattern) => {
      if (pattern in converted && converted[pattern as keyof T] != null && typeof converted[pattern as keyof T] === 'object' && 'toISOString' in (converted[pattern as keyof T] as any)) {
        (converted[pattern as keyof T] as any) = dateToISO8601(converted[pattern as keyof T] as any);
      }
    });
  }

  return converted;
}

/**
 * Convert array of entities with Date fields to contract types
 */
export function convertArrayDatesToISO<T extends Record<string, any>>(
  entities: T[],
  dateFields?: (keyof T)[]
): any[] {
  if (!Array.isArray(entities)) return entities;
  return entities.map((entity) => convertDatesToISO(entity, dateFields));
}

/**
 * Map channel pricing entity to contract type
 * Preserves nested pricingConfig structure from entity
 * Matches ChannelRateMapping class in contracts
 */
export function mapChannelRateMappingToContract(entity: any) {
  if (!entity) return null;

  return {
    id: entity.id,
    tenantId: entity.tenantId,
    hotelId: entity.hotelId,
    ratePlanId: entity.ratePlanId,
    channelProvider: entity.channelProvider,
    channelName: entity.channelName,
    externalRateId: entity.externalRateId,
    isActive: entity.isActive,
    pricingConfig: entity.pricingConfig ? {
      markupType: entity.pricingConfig.markupType,
      markupValue: entity.pricingConfig.markupValue,
      minRate: entity.pricingConfig.minRate,
      maxRate: entity.pricingConfig.maxRate,
      commissionIncluded: entity.pricingConfig.commissionIncluded,
    } : null,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };
}

/**
 * Map array of channel pricing entities to contract type
 */
export function mapChannelRateMappingsToContract(entities: any[]): any[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapChannelRateMappingToContract).filter((item) => item !== null);
}

/**
 * Map date-specific-rate entity to contract type
 * Converts Date fields to ISO strings
 */
export function mapSpecificDateRateToContract(entity: any) {
  if (!entity) return null;

  return {
    id: entity.id,
    tenantId: entity.tenantId,
    hotelId: entity.hotelId,
    roomTypeId: entity.roomTypeId,
    date: entity.date instanceof Date ? dateToISOString(entity.date) : entity.date,
    rate: entity.rate,
    currency: entity.currency,
    notes: entity.notes,
    isActive: entity.isActive,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };
}

/**
 * Map array of date-specific-rate entities to contract type
 */
export function mapSpecificDateRatesToContract(entities: any[]): any[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapSpecificDateRateToContract).filter((item) => item !== null);
}

/**
 * Map date-specific-rate calendar to contract type
 * Converts Record<string, DateSpecificRate> to SpecificDateRateCalendar
 */
export function mapDateRateCalendarToContract(
  roomTypeId: string,
  startDate: string | Date,
  endDate: string | Date,
  ratesRecord: Record<string, any> | DateSpecificRate[]
) {
  const dates = [];

  if (Array.isArray(ratesRecord)) {
    // If array, convert to date-indexed record
    ratesRecord.forEach((rate) => {
      const dateStr = rate.date instanceof Date ? dateToISOString(rate.date) : rate.date;
      dates.push({
        date: dateStr,
        rate: rate.rate,
        currency: rate.currency,
        notes: rate.notes,
        isActive: rate.isActive,
        hasSpecialRate: true,
      });
    });
  } else {
    // If record, iterate through keys
    Object.keys(ratesRecord).forEach((dateKey) => {
      const rate = ratesRecord[dateKey];
      dates.push({
        date: dateKey,
        rate: rate?.rate,
        currency: rate?.currency,
        notes: rate?.notes,
        isActive: rate?.isActive ?? true,
        hasSpecialRate: !!rate,
      });
    });
  }

  return {
    roomTypeId,
    startDate: startDate instanceof Date ? dateToISOString(startDate) : startDate,
    endDate: endDate instanceof Date ? dateToISOString(endDate) : endDate,
    dates,
  };
}

/**
 * Map seasonal adjustment entity to contract type
 * Converts Date fields and handles field mappings
 */
export function mapSeasonalAdjustmentToContract(entity: any) {
  if (!entity) return null;

  return {
    id: entity.id,
    tenantId: entity.tenantId,
    hotelId: entity.hotelId,
    roomTypeId: entity.roomTypeId,
    seasonName: entity.seasonName,
    startDate: entity.startDate instanceof Date ? dateToISOString(entity.startDate) : entity.startDate,
    endDate: entity.endDate instanceof Date ? dateToISOString(entity.endDate) : entity.endDate,
    adjustmentType: entity.adjustmentType,
    adjustmentValue: entity.adjustmentValue,
    description: entity.description,
    isActive: entity.isActive,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };
}

/**
 * Map array of seasonal adjustment entities to contract type
 */
export function mapSeasonalAdjustmentsToContract(entities: any[]): any[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapSeasonalAdjustmentToContract).filter((item) => item !== null);
}

/**
 * Convert numeric string fields to actual numbers
 * Handles TypeORM decimal column conversion (decimal/numeric types become strings)
 */
export function convertNumericStringsToNumbers<T extends Record<string, any>>(
  entity: T,
  numericFields?: (keyof T)[]
): any {
  if (!entity) return entity;

  const converted = { ...entity };

  // Default numeric fields for room type base rates
  const defaultNumericFields = ['baseRate', 'weekdayRate', 'weekendRate', 'hourlyRate', 'adjustmentValue', 'discount_value', 'extra_adult_charge', 'extra_child_charge'];

  const fieldsToConvert = numericFields && Array.isArray(numericFields) ? numericFields : (defaultNumericFields as any[]);

  fieldsToConvert.forEach((field) => {
    if (field in converted && converted[field] !== null && converted[field] !== undefined) {
      const value = converted[field];
      // Convert string to number if it's a string representation of a number
      if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) {
        (converted[field] as any) = parseFloat(value);
      }
    }
  });

  return converted;
}

/**
 * Convert array of entities with numeric string fields to numbers
 */
export function convertArrayNumericStringsToNumbers<T extends Record<string, any>>(
  entities: T[],
  numericFields?: (keyof T)[]
): any[] {
  if (!Array.isArray(entities)) return entities;
  return entities.map((entity) => convertNumericStringsToNumbers(entity, numericFields));
}

/**
 * Map room type base rate entity to contract type
 * Converts Date fields to ISO strings and numeric strings to numbers
 */
export function mapRoomTypeBaseRateToContract(entity: any) {
  if (!entity) return null;

  const converted = {
    id: entity.id,
    tenantId: entity.tenantId,
    hotelId: entity.hotelId,
    roomTypeId: entity.roomTypeId,
    baseRate: typeof entity.baseRate === 'string' ? parseFloat(entity.baseRate) : entity.baseRate,
    weekdayRate: typeof entity.weekdayRate === 'string' ? parseFloat(entity.weekdayRate) : entity.weekdayRate,
    weekendRate: typeof entity.weekendRate === 'string' ? parseFloat(entity.weekendRate) : entity.weekendRate,
    hourlyRate: typeof entity.hourlyRate === 'string' ? parseFloat(entity.hourlyRate) : entity.hourlyRate,
    useWeekdayWeekend: entity.useWeekdayWeekend,
    currency: entity.currency,
    isActive: entity.isActive,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };

  return converted;
}

/**
 * Map array of room type base rate entities to contract type
 */
export function mapRoomTypeBaseRatesToContract(entities: any[]): any[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapRoomTypeBaseRateToContract).filter((item) => item !== null);
}

/**
 * Map RatePlanPricing entity to contract Rate type
 * Converts Date fields to ISO strings, decimal strings to numbers
 */
export function mapRatePlanPricingToRate(entity: any): Rate {
  return {
    id: entity.id,
    tenantId: entity.tenantId,
    hotelId: entity.hotelId,
    roomTypeId: entity.roomTypeId,
    ratePlanId: entity.ratePlanId,
    basePrice: typeof entity.basePrice === 'string' ? parseFloat(entity.basePrice) : Number(entity.basePrice),
    startDate: entity.startDate instanceof Date ? dateToISOString(entity.startDate) : String(entity.startDate),
    endDate: entity.endDate instanceof Date ? dateToISOString(entity.endDate) : String(entity.endDate),
    currency: entity.currency ?? 'VND',
    status: entity.isActive ? 'ACTIVE' : 'INACTIVE',
    lengthOfStayRules: entity.lengthOfStayRules,
    isActive: entity.isActive,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };
}

/**
 * Map array of RatePlanPricing entities to contract Rate types
 */
export function mapRatePlanPricingsToRates(entities: any[]): Rate[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapRatePlanPricingToRate);
}

/**
 * Map ChannelRateMapping entity (from rate-plans module) to contract ChannelRateMappingResponse
 * Note: entity has channelProvider+channelName; contract has channelId — uses channelProvider as channelId
 */
export function mapChannelMappingToResponse(entity: any): ChannelRateMappingResponse {
  return {
    id: entity.id,
    ratePlanId: entity.ratePlanId,
    channelId: entity.channelProvider,
    externalRatePlanId: entity.externalRateId,
    isActive: entity.isActive,
    createdAt: dateToISO8601(entity.createdAt),
    updatedAt: dateToISO8601(entity.updatedAt),
  };
}

/**
 * Map array of ChannelRateMapping entities to contract ChannelRateMappingResponse types
 */
export function mapChannelMappingsToResponses(entities: any[]): ChannelRateMappingResponse[] {
  if (!Array.isArray(entities)) return [];
  return entities.map(mapChannelMappingToResponse);
}

/**
 * Interface for DateSpecificRate from service
 */
interface DateSpecificRate {
  id: string;
  tenantId: string;
  hotelId: string;
  roomTypeId: string;
  date: Date | string;
  rate: number;
  currency: string;
  notes?: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}
