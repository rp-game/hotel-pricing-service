import { NatsResponse } from '@hotel/contracts/common';

/**
 * Helper class for creating standardized NATS responses
 * Uses the canonical NatsResponse interface from @hotel/contracts
 */
export class NatsResponseHelper {
  static success<T>(data: T, messageEn?: string, messageVi?: string): NatsResponse<T> {
    const response: any = {
      success: true,
      data,
    };
    if (messageEn && messageVi) {
      response.message = { en: messageEn, vi: messageVi };
    }
    return response;
  }

  static error(messageVi: string, messageEn: string, status?: string): NatsResponse {
    return {
      success: false,
      status,
      message: { vi: messageVi, en: messageEn },
    };
  }

  static fromError(error: any, status?: string): NatsResponse {
    return {
      success: false,
      status,
      message: {
        vi: `Lỗi hệ thống định giá: ${error.message || 'Lỗi không xác định'}`,
        en: `Pricing system error: ${error.message || 'Unknown error'}`,
      },
    };
  }
}

// Re-export NatsResponse for convenience
export { NatsResponse };