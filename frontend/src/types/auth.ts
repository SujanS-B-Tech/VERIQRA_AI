export type UserRole = 'admin' | 'brand_manager' | 'content_creator' | 'reviewer';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  full_name: string;
  role?: UserRole;
}

export interface BootstrapStatusResponse {
  needs_admin_setup: boolean;
}

export interface BootstrapAdminData {
  email: string;
  password: string;
  full_name: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  bootstrapStatus: () => Promise<BootstrapStatusResponse>;
  bootstrapAdmin: (data: BootstrapAdminData) => Promise<void>;
  refreshUser: () => Promise<void>;
}

