export interface MovePricingResult {
  moveRequestId: string;
  currentRoomPricing: any;
  targetRoomPricing: any;
  priceDifference: number;
  totalPriceDifference: number;
  isUpgrade: boolean;
  isDowngrade: boolean;
  requiresPayment: boolean;
  refundAmount: number;
  additionalCharges: number;
  breakdown: {
    currentRoomTotal: number;
    targetRoomTotal: number;
    rateDifference: number;
    perNightDifference: number;
    adjustments: any;
  };
  recommendations: {
    requiresGuestApproval: boolean;
    shouldChargeGuest: boolean;
    shouldOfferCompensation: boolean;
    recommendedAction: string;
  };
}

export interface CalculateMovePricingRequest {
  tenantId: string;
  hotelId: string;
  bookingId: string;
  currentRoomId: string;
  currentRoomTypeId: string;
  targetRoomId: string;
  targetRoomTypeId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  moveRequestId: string;
  reason?: string;
  priority?: string;
}

export interface QuickPricingEstimateRequest {
  tenantId: string;
  hotelId: string;
  currentRoomTypeId: string;
  targetRoomTypeId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests?: number;
}