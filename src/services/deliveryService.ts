import api from './api';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'FAILED_PERMANENT';

export interface DeliveryResponse {
  orderId: string;
  orderNumber: string;
  customerName: string | null;
  customerPhone: string | null;
  district: string | null;
  status: DeliveryStatus;
  driverId: string | null;
  driverName: string | null;
  scheduledDate: string | null;
  notes: string | null;
  deliveredAt: string | null;
  driverNotes: string | null;
  deliveryPhotoUrl: string | null;
  deliverySignatureUrl: string | null;
  tripId: string | null;
  deliveryFailureReason: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const deliveryService = {
  getDeliveries: async (params?: { status?: string; district?: string; tripId?: string }): Promise<DeliveryResponse[]> => {
    const response = await api.get<ApiResponse<DeliveryResponse[]>>('/deliveries', { params });
    const items = response.data.data ?? [];
    console.log('[deliveryService] getDeliveries raw response:', response.data);
    console.log('[deliveryService] getDeliveries items count:', items.length);
    if (items.length > 0) {
      console.log('[deliveryService] first item keys:', Object.keys(items[0]));
      console.log('[deliveryService] first item district field:', items[0].district);
    }
    return items;
  },

  getMyDeliveries: async (): Promise<DeliveryResponse[]> => {
    const response = await api.get<ApiResponse<DeliveryResponse[]>>('/deliveries/mine');
    const items = response.data.data ?? [];
    console.log('[deliveryService] getMyDeliveries raw response:', response.data);
    return items;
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

  updateScheduleDate: async (orderId: string, scheduledDate: string): Promise<DeliveryResponse> => {
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/schedule`, { scheduledDate });
    return response.data.data!;
  },
};
