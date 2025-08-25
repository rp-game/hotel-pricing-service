/**
 * Event Service Interface Definitions
 * Used for NATS event publishing from pricing service
 */

export interface RateChangedEventPayload {
  eventType: 'rate-changed';
  eventId: string;
  timestamp: string;
  tenantId: string;
  hotelId: string;
  roomTypeId: string;
  dateRange: {
    startDate: string;
    endDate: string;
  };
  source: 'pricing-service';
}

export interface PromotionCreatedEventPayload {
  eventType: 'promotion-created';
  eventId: string;
  timestamp: string;
  tenantId: string;
  hotelId: string;
  promotionId: string;
  promotionDetails: {
    name: string;
    description?: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    startDate: string;
    endDate: string;
    roomTypeIds?: string[];
    minStay?: number;
    maxStay?: number;
    blackoutDates?: string[];
    isActive: boolean;
  };
  source: 'pricing-service';
}

export interface DateRangeInput {
  startDate: string;
  endDate: string;
}