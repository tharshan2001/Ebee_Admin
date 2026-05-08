import api from './api';
import type { UserProfileResponse } from '../types';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name?: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role?: 'ADMIN' | 'AGENT';
}

export interface AuthResponse {
  token?: string;
  refreshToken?: string;
  userId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  expiresAt?: string;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
}

export const authService = {
  login: async (data: LoginRequest): Promise<AuthResponse> => {
    console.log('[AuthService] Attempting login for:', data.email);
    const response = await api.post('/auth/login', data);
    console.log('[AuthService] Login response:', response.data);
    return response.data.data;
  },

  register: async (data: RegisterRequest): Promise<UserResponse> => {
    console.log('[AuthService] Attempting registration for:', data.email);
    const response = await api.post('/auth/register', data);
    console.log('[AuthService] Registration response:', response.data);
    return response.data.data;
  },

  logout: async (): Promise<void> => {
    console.log('[AuthService] Logging out');
    await api.post('/auth/logout');
  },

  refreshToken: async (): Promise<AuthResponse> => {
    console.log('[AuthService] Refreshing token');
    const response = await api.post('/auth/refresh');
    return response.data.data;
  },

  getCurrentUser: async (): Promise<UserProfileResponse> => {
    console.log('[AuthService] Fetching current user');
    const response = await api.get('/users/me');
    return response.data.data;
  },
};
