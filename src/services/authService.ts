import api from './api';
import type { UserProfileResponse } from '../types';

export interface LoginRequest {
  email: string;
  password: string;
  role?: 'ADMIN' | 'AGENT' | 'DRIVER';
}

export interface AuthResponse {
  token?: string;
  refreshToken?: string;
  userId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  mustChangePassword?: boolean;
  expiresAt?: string;
  driverId?: string;
  licenseNumber?: string;
  contactNumber?: string;
  driverAvailability?: string;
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

  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },

  forgotPassword: async (email: string): Promise<void> => {
    await api.post('/auth/forgot-password', { email });
  },

  verifyOtp: async (email: string, otp: string): Promise<{ resetToken: string }> => {
    const response = await api.post('/auth/verify-otp', { email, otp });
    return response.data.data;
  },

  resetPassword: async (resetToken: string, newPassword: string): Promise<void> => {
    await api.post('/auth/reset-password', { resetToken, newPassword });
  },
};
