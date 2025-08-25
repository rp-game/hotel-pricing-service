export interface NatsResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    vi: string;
    en: string;
  };
}

export class NatsResponseHelper {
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