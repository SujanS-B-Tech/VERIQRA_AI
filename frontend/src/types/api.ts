export * from './auth';
export * from './workspace';
export * from './governance';

export interface DatabaseHealthStatus {
  status: 'connected' | 'disconnected';
  dialect: string;
  latency_ms: number;
  error?: string | null;
}

export interface SystemInfo {
  project_name: string;
  tagline: string;
  version: string;
  environment: string;
  debug: boolean;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  system: SystemInfo;
  database: DatabaseHealthStatus;
  modules: Record<string, 'active' | 'pending' | 'completed'>;
}

export interface ReadinessResponse {
  ready: boolean;
  database: string;
  dialect?: string;
  error?: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}
