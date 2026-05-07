import api from './api';
import type { Commission } from '../types';

export type CommissionStatus = 'pending' | 'locked' | 'payable' | 'paid' | 'reversed';

export interface CommissionCalculateRequest {
  orderId: string;
  agentId: string;
  amount: number;
}

export const commissionService = {
  calculateCommission: async (data: CommissionCalculateRequest): Promise<Commission> => {
    const response = await api.post('/commissions/calculate', data);
    return response.data.data;
  },

  approveCommission: async (id: string): Promise<Commission> => {
    const response = await api.put(`/commissions/${id}/approve`);
    return response.data.data;
  },

  markAsProcessing: async (id: string): Promise<Commission> => {
    const response = await api.put(`/commissions/${id}/process`);
    return response.data.data;
  },

  markAsPaid: async (id: string): Promise<Commission> => {
    const response = await api.put(`/commissions/${id}/pay`);
    return response.data.data;
  },

  rejectCommission: async (id: string, reason: string): Promise<Commission> => {
    const response = await api.put(`/commissions/${id}/reject`, null, {
      params: { reason },
    });
    return response.data.data;
  },

  getCommissionsByAgent: async (agentId: string): Promise<Commission[]> => {
    const response = await api.get(`/commissions/agent/${agentId}`);
    return response.data.data;
  },

  getAllCommissions: async (): Promise<Commission[]> => {
    const response = await api.get('/commissions');
    return response.data.data;
  },

  getCommissionsByStatus: async (status: CommissionStatus): Promise<Commission[]> => {
    const response = await api.get(`/commissions/status/${status}`);
    return response.data.data;
  },

  getCommissionById: async (id: string): Promise<Commission> => {
    const response = await api.get(`/commissions/${id}`);
    return response.data.data;
  },
};
