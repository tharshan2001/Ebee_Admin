import api from './api';
import type { TripOrderMarker } from '../types';

export type TripStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface TripResponse {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  notes: string | null;
  mileageKm: number | null;
  driverId: string | null;
  driverName: string | null;
  orderCount: number;
  paidOrderCount: number;
  partialOrderCount: number;
  unpaidOrderCount: number;
  expectedAmount: number;
  collectedAmount: number;
  outstandingAmount: number;
  netAmount: number;
  totalExpenses: number;
  petrolCost: number;
  parkingCost: number;
  tollCost: number;
  travelCost: number;
  maintenanceCost: number;
  otherCost: number;
  orderIds: string[];
  expenses: ExpenseResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseResponse {
  id: string;
  driverId: string;
  driverName: string | null;
  tripId: string | null;
  tripName: string | null;
  category: string;
  amount: number;
  distanceKm: number | null;
  description: string | null;
  status: string;
  createdAt: string;
}

export interface CreateTripRequest {
  name: string;
  driverId: string | null;
  startDate: string;
  endDate: string;
  notes?: string;
}

export interface UpdateTripRequest {
  name?: string;
  driverId?: string | null;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export interface AddOrdersToTripRequest {
  orderIdsToAdd: string[];
  orderIdsToRemove: string[];
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export const tripService = {
  getTrips: async (params?: {
    status?: TripStatus;
    driverId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<TripResponse[]> => {
    const response = await api.get<ApiResponse<TripResponse[]>>('/trips', { params });
    return response.data.data ?? [];
  },

  getTripsPaginated: async (params?: {
    page?: number;
    size?: number;
    sort?: string;
    status?: TripStatus;
    driverId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PageResponse<TripResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<TripResponse>>>('/trips/paginated', { params });
    return response.data.data!;
  },

  getTripById: async (tripId: string): Promise<TripResponse> => {
    const response = await api.get<ApiResponse<TripResponse>>(`/trips/${tripId}`);
    return response.data.data!;
  },

  createTrip: async (data: CreateTripRequest): Promise<TripResponse> => {
    const response = await api.post<ApiResponse<TripResponse>>('/trips', data);
    return response.data.data!;
  },

  updateTrip: async (tripId: string, data: UpdateTripRequest): Promise<TripResponse> => {
    const response = await api.put<ApiResponse<TripResponse>>(`/trips/${tripId}`, data);
    return response.data.data!;
  },

  deleteTrip: async (tripId: string): Promise<void> => {
    await api.delete(`/trips/${tripId}`);
  },

  addOrdersToTrip: async (tripId: string, data: AddOrdersToTripRequest): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/orders`, data);
    return response.data.data!;
  },

  startTrip: async (tripId: string): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/start`);
    return response.data.data!;
  },

  completeTrip: async (tripId: string): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/complete`);
    return response.data.data!;
  },

  cancelTrip: async (tripId: string): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/cancel`);
    return response.data.data!;
  },

  getTripOrderMarkers: async (tripId: string): Promise<TripOrderMarker[]> => {
    const response = await api.get<ApiResponse<TripOrderMarker[]>>(`/trips/${tripId}/order-markers`);
    return response.data.data ?? [];
  },

  getActiveTripOrderMarkers: async (driverId: string): Promise<TripOrderMarker[]> => {
    const response = await api.get<ApiResponse<TripOrderMarker[]>>(`/trips/driver/${driverId}/active/order-markers`);
    return response.data.data ?? [];
  },
};
