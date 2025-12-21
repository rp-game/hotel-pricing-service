import { NatsResponse } from '@hotel/contracts/common';

/**
 * Helper class for creating standardized NATS responses
 * Uses the canonical NatsResponse interface from @hotel/contracts
 */
export class NatsResponseHelper {
  // Re-export NatsResponse for backwards compatibility
  static NatsResponse = NatsResponse;
  static success<T>(data: T): NatsResponse<T> {
    return {
      success: true,
      data,
    };
  }

  static error(messageVi: string, messageEn: string): NatsResponse {
    return {
      success: false,
      error: {
        vi: messageVi,
        en: messageEn,
      },
    };
  }

  static fromError(error: any): NatsResponse {
    return {
      success: false,
      error: {
        vi: `Lỗi hệ thống định giá: ${error.message || 'Lỗi không xác định'}`,
        en: `Pricing system error: ${error.message || 'Unknown error'}`,
      },
    };
  }
}

// Re-export NatsResponse for convenience
export { NatsResponse };