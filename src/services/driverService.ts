import api from './api';
import { extractContent, fetchAllPages, toPageResponse, type PageResponse } from '../lib/pageResponse';

export interface DriverResponse {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  licenseNumber: string;
  availability: 'AVAILABLE' | 'ON_TRIP' | 'OFFLINE' | 'SUSPENDED';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DriverWithCredentialsResponse extends DriverResponse {
  generatedPassword?: string;
}

export interface CreateDriverRequest {
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  licenseNumber?: string;
}

export interface UpdateDriverRequest {
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  licenseNumber?: string;
}

export interface UpdateAvailabilityRequest {
  availability: DriverResponse['availability'];
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const driverService = {
  /** Every driver, for pickers. */
  getAllDrivers: (): Promise<DriverResponse[]> =>
    fetchAllPages((page, size) => driverService.getAllDriversPaginated({ page, size })),

  /** How many drivers are in each state. */
  getCounts: async (): Promise<Record<DriverResponse['availability'], number>> => {
    const response = await api.get<ApiResponse<Record<DriverResponse['availability'], number>>>('/drivers/counts');
    return response.data.data!;
  },

  getAllDriversPaginated: async (params?: { availability?: string; search?: string; page?: number; size?: number; sort?: string }): Promise<PageResponse<DriverResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<DriverResponse> | DriverResponse[]>>('/drivers', { params });
    return toPageResponse(response.data.data);
  },

  getAvailableDrivers: async (): Promise<DriverResponse[]> => {
    const response = await api.get<ApiResponse<PageResponse<DriverResponse> | DriverResponse[]>>('/drivers/available?page=0&size=100');
    return extractContent(response.data.data);
  },

  getDriverById: async (id: string): Promise<DriverResponse> => {
    const response = await api.get<ApiResponse<DriverResponse>>(`/drivers/${id}`);
    return response.data.data!;
  },

  createDriver: async (data: CreateDriverRequest): Promise<DriverWithCredentialsResponse> => {
    const response = await api.post<ApiResponse<DriverWithCredentialsResponse>>('/drivers', data);
    return response.data.data!;
  },

  updateDriver: async (id: string, data: UpdateDriverRequest): Promise<DriverResponse> => {
    const response = await api.patch<ApiResponse<DriverResponse>>(`/drivers/${id}`, data);
    return response.data.data!;
  },

  updateAvailability: async (id: string, availability: DriverResponse['availability']): Promise<DriverResponse> => {
    const response = await api.patch<ApiResponse<DriverResponse>>(`/drivers/${id}/availability`, { availability });
    return response.data.data!;
  },
};
