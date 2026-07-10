import api from './api';
import type { UserResponse, UserProfileResponse, Role } from '../types';

export interface UserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  role: Role;
}

export interface UserUpdateRequest {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
}

function mapUser(raw: Record<string, unknown>): UserResponse {
  return {
    id: String(raw.id ?? ''),
    name: `${raw.firstName || ''} ${raw.lastName || ''}`.trim() || String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    role: raw.role as Role,
    status: String(raw.status ?? '').toLowerCase(),
    createdAt: String(raw.createdAt ?? ''),
  }
}

export const userService = {
  createUser: async (data: UserRequest): Promise<UserResponse> => {
    const response = await api.post('/users', data);
    return mapUser(response.data.data);
  },

  getCurrentUser: async (): Promise<UserProfileResponse> => {
    const response = await api.get('/users/me');
    return response.data.data;
  },

  getUserById: async (id: string): Promise<UserResponse> => {
    const response = await api.get(`/users/${id}`);
    return mapUser(response.data.data);
  },

  getAllUsers: async (): Promise<UserResponse[]> => {
    const response = await api.get('/users');
    return (response.data.data || []).map(mapUser);
  },

  getUsersByRole: async (role: Role): Promise<UserResponse[]> => {
    const response = await api.get(`/users/role/${role}`);
    return (response.data.data || []).map(mapUser);
  },

  updateUser: async (id: string, data: UserUpdateRequest): Promise<UserResponse> => {
    const response = await api.patch(`/users/${id}`, data);
    return mapUser(response.data.data);
  },

  deleteUser: async (id: string): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  activateUser: async (id: string): Promise<UserResponse> => {
    const response = await api.put(`/users/${id}/activate`);
    return mapUser(response.data.data);
  },
};
