import api from './api';

export interface DriverResponse {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  licenseNumber: string;
  contactNumber: string;
  availability: 'AVAILABLE' | 'ON_TRIP' | 'OFFLINE' | 'SUSPENDED';
  isActive: boolean;
  createdAt: string;
  generatedPassword?: string;
}

export interface CreateDriverRequest {
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  licenseNumber?: string;
  contactNumber?: string;
}

export interface UpdateDriverRequest {
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  licenseNumber?: string;
  contactNumber?: string;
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
  getAllDrivers: async (params?: { availability?: string }): Promise<DriverResponse[]> => {
    const response = await api.get<ApiResponse<DriverResponse[]>>('/drivers', { params });
    return response.data.data ?? [];
  },

  getAvailableDrivers: async (): Promise<DriverResponse[]> => {
    const response = await api.get<ApiResponse<DriverResponse[]>>('/drivers/available');
    return response.data.data ?? [];
  },

  getDriverById: async (id: string): Promise<DriverResponse> => {
    const response = await api.get<ApiResponse<DriverResponse>>(`/drivers/${id}`);
    return response.data.data!;
  },

  createDriver: async (data: CreateDriverRequest): Promise<DriverResponse> => {
    const response = await api.post<ApiResponse<DriverResponse>>('/drivers', data);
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
