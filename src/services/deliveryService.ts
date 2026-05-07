import api from './api';
import type { Delivery } from '../types';

export const deliveryService = {
  getAllDeliveries: async (): Promise<Delivery[]> => {
    const response = await api.get('/deliveries');
    return response.data.data;
  },

  getDeliveryById: async (id: string): Promise<Delivery> => {
    const response = await api.get(`/deliveries/${id}`);
    return response.data.data;
  },

  getDeliveriesByOrder: async (orderId: string): Promise<Delivery[]> => {
    const response = await api.get(`/deliveries/order/${orderId}`);
    return response.data.data;
  },

  getDeliveriesByDriver: async (driverId: string): Promise<Delivery[]> => {
    const response = await api.get(`/deliveries/driver/${driverId}`);
    return response.data.data;
  },

  updateDeliveryStatus: async (id: string, status: Delivery['status']): Promise<Delivery> => {
    const response = await api.patch(`/deliveries/${id}/status`, null, {
      params: { status },
    });
    return response.data.data;
  },

  assignDriver: async (deliveryId: string, driverId: string): Promise<Delivery> => {
    const response = await api.patch(`/deliveries/${deliveryId}/assign`, null, {
      params: { driverId },
    });
    return response.data.data;
  },
};
