import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getStoredToken } from '../services/api';
import type { User, LoginCredentials, RegisterData, AuthContextType } from '../types/api';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const DEMO_CREDENTIALS: Record<string, { email: string; name: string; role: string }> = {
  admin: { email: 'sujan@veriqra.ai', name: 'Sujan S', role: 'admin' },
  brand_manager: { email: 'manager@veriqra.ai', name: 'Elena Vance', role: 'brand_manager' },
  content_creator: { email: 'creator@veriqra.ai', name: 'Marcus Reid', role: 'content_creator' },
  reviewer: { email: 'reviewer@veriqra.ai', name: 'Dr. Sarah Chen', role: 'reviewer' },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await api.getMe();
      setUser(me);
      setToken(currentToken);
    } catch {
      api.logout();
      setUser(null);
      setToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
      const res = await api.login(credentials);
      setUser(res.user);
      setToken(res.access_token);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterData) => {
    setIsLoading(true);
    try {
      const res = await api.register(data);
      setUser(res.user);
      setToken(res.access_token);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    api.logout();
    setUser(null);
    setToken(null);
  };

  const quickLogin = async (email: string) => {
    return login({ email, password: 'Password123!' });
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
    quickLogin,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

