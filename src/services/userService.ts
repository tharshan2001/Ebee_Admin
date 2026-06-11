import api from './api';
import type { UserResponse, UserProfileResponse } from '../types';

export interface UserRequest {
  name: string;
  email: string;
  password: string;
  role: 'ADMIN' | 'AGENT' | 'DRIVER';
}

export interface UserUpdateRequest {
  name?: string;
  email?: string;
  password?: string;
  status?: 'active' | 'inactive';
}

export const userService = {
  createUser: async (data: UserRequest): Promise<UserResponse> => {
    const response = await api.post('/users', data);
    return response.data.data;
  },

  getCurrentUser: async (): Promise<UserProfileResponse> => {
    const response = await api.get('/users/me');
    return response.data.data;
  },

  getUserById: async (id: string): Promise<UserResponse> => {
    const response = await api.get(`/users/${id}`);
    return response.data.data;
  },

  getAllUsers: async (): Promise<UserResponse[]> => {
    const response = await api.get('/users');
    return response.data.data;
  },

  getUsersByRole: async (role: 'ADMIN' | 'AGENT' | 'DRIVER'): Promise<UserResponse[]> => {
    const response = await api.get(`/users/role/${role}`);
    return response.data.data;
  },

  updateUser: async (id: string, data: UserUpdateRequest): Promise<UserResponse> => {
    const response = await api.patch(`/users/${id}`, data);
    return response.data.data;
  },

  deleteUser: async (id: string): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  activateUser: async (id: string): Promise<UserResponse> => {
    const response = await api.put(`/users/${id}/activate`);
    return response.data.data;
  },
};
