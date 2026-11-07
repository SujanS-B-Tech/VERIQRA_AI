import type { HealthResponse, ReadinessResponse, ApiErrorResponse } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  code: string;
  statusCode: number;
  details?: unknown;
  timestamp?: string;

  constructor(message: string, code: string, statusCode: number, details?: unknown, timestamp?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = timestamp;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  
  if (!response.ok) {
    if (isJson) {
      try {
        const errorData: ApiErrorResponse = await response.json();
        throw new ApiError(
          errorData.error.message || 'Server error occurred',
          errorData.error.code || 'UNKNOWN_ERROR',
          response.status,
          errorData.error.details,
          errorData.error.timestamp
        );
      } catch (e) {
        if (e instanceof ApiError) throw e;
      }
    }
    throw new ApiError(
      `HTTP error: ${response.status} ${response.statusText}`,
      'HTTP_ERROR',
      response.status
    );
  }

  return response.json() as Promise<T>;
}

export const api = {
  /**
   * Fetches real-time system and database health status from the backend.
   */
  async getHealth(): Promise<HealthResponse> {
    const res = await fetch(`${API_BASE_URL}/api/v1/health`, {
      headers: {
        'Accept': 'application/json',
      },
    });
    return handleResponse<HealthResponse>(res);
  },

  /**
   * Probes backend readiness.
   */
  async getReadiness(): Promise<ReadinessResponse> {
    const res = await fetch(`${API_BASE_URL}/api/v1/health/ready`, {
      headers: {
        'Accept': 'application/json',
      },
    });
    return handleResponse<ReadinessResponse>(res);
  },

  /**
   * Triggers a simulated backend error to verify centralized exception handling.
   */
  async simulateError(errorType: 'bad_request' | 'not_found' | 'unhandled'): Promise<unknown> {
    const res = await fetch(`${API_BASE_URL}/api/v1/health/simulate-error?error_type=${errorType}`, {
      headers: {
        'Accept': 'application/json',
      },
    });
    return handleResponse<unknown>(res);
  },
};
