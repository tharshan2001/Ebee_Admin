import api from './api';
import type { TripOrderMarker } from '../types';

/** The office confirms a trip (ADMIN_COMPLETED); then the driver or the office closes it (DONE, final). */
export type TripStatus = 'PLANNED' | 'IN_PROGRESS' | 'ADMIN_COMPLETED' | 'DONE' | 'CANCELLED';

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
  startMeterKm: number | null;
  endMeterKm: number | null;
  driverId: string | null;
  driverName: string | null;
  orderCount: number;
  deliveredOrderCount: number;
  failedOrderCount: number;
  /** Orders that still keep the trip from being confirmed. */
  openOrderCount: number;
  paidOrderCount: number;
  partialOrderCount: number;
  unpaidOrderCount: number;
  expectedAmount: number;
  collectedAmount: number;
  outstandingAmount: number;
  netAmount: number;
  totalExpenses: number;
  orderIds: string[];
  expenses: ExpenseResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseResponse {
  id: string;
  category: string;
  amount: number;
  description: string | null;
  receiptUrl: string | null;
  dateIncurred: string;
  status: string;
  createdById: string;
  createdByEmail: string;
  createdByName: string;
  driverId: string | null;
  driverName: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  paidAt: string | null;
  paymentReference: string | null;
  tripId: string | null;
  tripName: string | null;
  distanceKm: number | null;
  litres?: number | null;
  createdAt: string;
  updatedAt: string;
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

  /** How many trips are in each status. */
  getStatusCounts: async (params?: {
    search?: string;
    driverId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<Record<TripStatus, number>> => {
    const response = await api.get<ApiResponse<Record<TripStatus, number>>>('/trips/status-counts', { params });
    return response.data.data!;
  },

  getTripsPaginated: async (params?: {
    search?: string;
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

  /** The office confirms the trip; the driver can then finish it. */
  completeTrip: async (tripId: string): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/complete`);
    return response.data.data!;
  },

  /** Closes a confirmed trip with the end meter reading. DONE is final. */
  finishTrip: async (tripId: string, endMeterKm: number): Promise<TripResponse> => {
    const response = await api.patch<ApiResponse<TripResponse>>(`/trips/${tripId}/finish`, null, { params: { endMeterKm } });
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
