import type {
  HealthResponse,
  ReadinessResponse,
  ApiErrorResponse,
  User,
  UserRole,
  LoginCredentials,
  RegisterData,
  TokenResponse,
} from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';
const TOKEN_STORAGE_KEY = 'veriqra_access_token';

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

let activeToken: string | null = localStorage.getItem(TOKEN_STORAGE_KEY);

export function getStoredToken(): string | null {
  return activeToken;
}

export function setStoredToken(token: string | null): void {
  activeToken = token;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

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
  // System Health Endpoints
  getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>('/api/v1/health');
  },

  getReadiness(): Promise<ReadinessResponse> {
    return request<ReadinessResponse>('/api/v1/health/ready');
  },

  simulateError(errorType: 'bad_request' | 'not_found' | 'unhandled'): Promise<unknown> {
    return request<unknown>(`/api/v1/health/simulate-error?error_type=${errorType}`);
  },

  // Authentication Endpoints
  async register(data: RegisterData): Promise<TokenResponse> {
    const res = await request<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setStoredToken(res.access_token);
    return res;
  },

  async login(credentials: LoginCredentials): Promise<TokenResponse> {
    const res = await request<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    setStoredToken(res.access_token);
    return res;
  },

  logout(): void {
    setStoredToken(null);
  },

  getMe(): Promise<User> {
    return request<User>('/api/v1/auth/me');
  },

  updateProfile(data: { full_name?: string; avatar_url?: string }): Promise<User> {
    return request<User>('/api/v1/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // User Management (Admin / Brand Manager)
  getUsers(): Promise<User[]> {
    return request<User[]>('/api/v1/auth/users');
  },

  createUser(data: { email: string; password: string; full_name: string; role: UserRole }): Promise<User> {
    return request<User>('/api/v1/auth/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateUserRole(userId: string, role: UserRole): Promise<User> {
    return request<User>(`/api/v1/auth/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  toggleUserStatus(userId: string, isActive: boolean): Promise<User> {
    return request<User>(`/api/v1/auth/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  // Role Access Verification Probes
  testRoleAccess(role: UserRole): Promise<{ status: string; role: string; message: string }> {
    const endpointMap: Record<UserRole, string> = {
      admin: '/api/v1/auth/test/admin-only',
      brand_manager: '/api/v1/auth/test/brand-manager-only',
      content_creator: '/api/v1/auth/test/content-creator-only',
      reviewer: '/api/v1/auth/test/reviewer-only',
    };
    return request<{ status: string; role: string; message: string }>(endpointMap[role]);
  },
};
