import api from './api';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED';

export interface DeliveryResponse {
  orderId: string;
  orderNumber: string;
  customerName: string | null;
  customerPhone: string | null;
  district: string;
  status: DeliveryStatus;
  driverId: string | null;
  driverName: string | null;
  scheduledDate: string | null;
  notes: string | null;
  tripId: string | null;
  deliveredAt: string | null;
  failureReason: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const deliveryService = {
  getDeliveries: async (params?: { status?: string; district?: string; tripId?: string }): Promise<DeliveryResponse[]> => {
    const response = await api.get<ApiResponse<DeliveryResponse[]>>('/deliveries', { params });
    return response.data.data ?? [];
  },

  getMyDeliveries: async (): Promise<DeliveryResponse[]> => {
    const response = await api.get<ApiResponse<DeliveryResponse[]>>('/deliveries/mine');
    return response.data.data ?? [];
  },

  getDeliveryDetail: async (orderId: string): Promise<DeliveryResponse> => {
    const response = await api.get<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}`);
    return response.data.data!;
  },

  assignDriver: async (orderId: string, driverId: string): Promise<DeliveryResponse> => {
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/assign`, { driverId });
    return response.data.data!;
  },

  updateStatus: async (orderId: string, status: DeliveryStatus): Promise<DeliveryResponse> => {
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/status`, { status });
    return response.data.data!;
  },
};
