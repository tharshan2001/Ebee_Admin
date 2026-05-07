import api from './api';
import type { Payout } from '../types';

export const payoutService = {
  getAllPayouts: async (): Promise<Payout[]> => {
    const response = await api.get('/payouts');
    return response.data.data;
  },

  getPayoutById: async (id: string): Promise<Payout> => {
    const response = await api.get(`/payouts/${id}`);
    return response.data.data;
  },

  getPayoutsByAgent: async (agentId: string): Promise<Payout[]> => {
    const response = await api.get(`/payouts/agent/${agentId}`);
    return response.data.data;
  },

  createPayoutBatch: async (agentIds: string[]): Promise<Payout[]> => {
    const response = await api.post('/payouts/batch', { agentIds });
    return response.data.data;
  },

  processPayout: async (id: string): Promise<Payout> => {
    const response = await api.put(`/payouts/${id}/process`);
    return response.data.data;
  },

  downloadPayoutPdf: async (id: string): Promise<Blob> => {
    const response = await api.get(`/payouts/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },
};
