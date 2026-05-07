import api from './api';
import type { Order, OrderStatus } from '../types';

export interface OrderItemRequest {
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRequest {
  customerId: string;
  customerName: string;
  customerAddress: string;
  agentCodeUsed: string;
  items: OrderItemRequest[];
}

export const orderService = {
  createOrder: async (data: OrderRequest): Promise<Order> => {
    const response = await api.post('/orders', data);
    return response.data.data;
  },

  getOrderById: async (id: string): Promise<Order> => {
    const response = await api.get(`/orders/${id}`);
    return response.data.data;
  },

  getOrderByNumber: async (orderNumber: string): Promise<Order> => {
    const response = await api.get(`/orders/number/${orderNumber}`);
    return response.data.data;
  },

  getOrdersByAgentId: async (agentId: string): Promise<Order[]> => {
    const response = await api.get(`/orders/agent/${agentId}`);
    return response.data.data;
  },

  getAllOrders: async (): Promise<Order[]> => {
    const response = await api.get('/orders');
    return response.data.data;
  },

  updateOrderStatus: async (id: string, status: OrderStatus): Promise<Order> => {
    const response = await api.patch(`/orders/${id}/status`, null, {
      params: { status },
    });
    return response.data.data;
  },

  cancelOrder: async (id: string): Promise<Order> => {
    const response = await api.patch(`/orders/${id}/cancel`);
    return response.data.data;
  },
};
