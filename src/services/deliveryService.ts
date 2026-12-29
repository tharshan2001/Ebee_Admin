import api from './api';
import { toPageResponse } from '../lib/pageResponse';
import type { PageResponse } from '../lib/pageResponse';

import type { RefundChoice } from './orderService';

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
  /** When the latest attempt failed, while the delivery is failed (absent from older backends). */
  failedAt?: string | null;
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
  getDeliveries: async (params?: { status?: string; district?: string; tripId?: string; closedWithinDays?: number; page?: number; size?: number; sort?: string }): Promise<PageResponse<DeliveryResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<DeliveryResponse>>>('/deliveries', { params });
    return toPageResponse(response.data.data);
  },

  /**
   * Every delivery matching the filters. The board used to call getDeliveries() with no size, so it
   * only ever showed the newest 20. Pages through at the backend's maximum page size (200).
   */
  getAllDeliveries: async (params?: { closedWithinDays?: number }): Promise<DeliveryResponse[]> => {
    const all: DeliveryResponse[] = [];
    for (let page = 0; ; page++) {
      const res = await deliveryService.getDeliveries({ ...params, page, size: 200 });
      all.push(...res.content);
      if (res.last || res.content.length === 0 || page + 1 >= res.totalPages) return all;
    }
  },

  /** A driver's own open deliveries: the backend only lets admins list everyone's. */
  getAllMyDeliveries: async (): Promise<DeliveryResponse[]> => {
    const all: DeliveryResponse[] = [];
    for (let page = 0; ; page++) {
      const response = await api.get<ApiResponse<PageResponse<DeliveryResponse>>>('/deliveries/mine', { params: { page, size: 200 } });
      const res = toPageResponse(response.data.data);
      all.push(...res.content);
      if (res.last || res.content.length === 0 || page + 1 >= res.totalPages) return all;
    }
  },

  getDeliveryDetail: async (orderId: string): Promise<DeliveryResponse> => {
    const response = await api.get<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}`);
    return response.data.data!;
  },

  /**
   * refundChoice is required by the backend when marking FAILED_PERMANENT an order the customer has
   * already paid something for: give the money back (REFUND) or keep it as advance (CREDIT_ADVANCE).
   * Drivers are given deliveries by adding the order to a trip (tripService.addOrdersToTrip).
   */
  updateStatus: async (orderId: string, status: DeliveryStatus, reason?: string,
                       refundChoice?: RefundChoice): Promise<DeliveryResponse> => {
    const body: { status: DeliveryStatus; reason?: string; refundChoice?: RefundChoice } = { status };
    if (reason) body.reason = reason;
    if (refundChoice) body.refundChoice = refundChoice;
    const response = await api.patch<ApiResponse<DeliveryResponse>>(`/deliveries/${orderId}/status`, body);
    return response.data.data!;
  },

};
