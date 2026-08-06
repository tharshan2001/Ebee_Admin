import api from './api';
import { toPageResponse } from '../lib/pageResponse';
import type { PageResponse } from '../lib/pageResponse';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'FAILED_PERMANENT';

export interface DeliveryResponse {
  orderId: string;
  orderNumber: string;
  orderStatus: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerStreet: string | null;
  customerAddressLine2: string | null;
  customerCity: string | null;
  customerPostalCode: string | null;
  customerDistrict: string | null;
  customerCountry: string | null;
  district: string | null;
  status: DeliveryStatus;
  driverId: string | null;
  driverName: string | null;
  tripId: string | null;
  tripName: string | null;
  scheduledDate: string | null;
  notes: string | null;
  deliveryNotes: string | null;
  driverNotes: string | null;
  deliveredAt: string | null;
  deliveryFailureReason: string | null;
  deliveryPhotoUrl: string | null;
  deliverySignatureUrl: string | null;
  totalAmount: number | null;
  paidAmount: number | null;
  outstandingBalance: number | null;
  paymentStatus: string | null;
  createdAt: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const deliveryService = {
  getDeliveries: async (params?: { status?: string; district?: string; tripId?: string; page?: number; size?: number; sort?: string }): Promise<PageResponse<DeliveryResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<DeliveryResponse>>>('/deliveries', { params });
    return toPageResponse(response.data.data);
  },

  getMyDeliveries: async (params?: { includeCompleted?: boolean; page?: number; size?: number; sort?: string }): Promise<PageResponse<DeliveryResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<DeliveryResponse>>>('/deliveries/mine', { params });
    return toPageResponse(response.data.data);
  },

  getDeliveryDetail: async (orderId: string): Promise<DeliveryResponse> => {
    const response = await api.get<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}`);
    return response.data.data!;
  },

  assignDriver: async (orderId: string, driverId: string): Promise<DeliveryResponse> => {
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/assign`, { driverId });
    return response.data.data!;
  },

  updateStatus: async (orderId: string, status: DeliveryStatus, reason?: string): Promise<DeliveryResponse> => {
    const body: { status: DeliveryStatus; reason?: string } = { status };
    if (reason) body.reason = reason;
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/status`, body);
    return response.data.data!;
  },

};
