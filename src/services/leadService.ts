import api from './api';
import type { Lead } from '../types';

export const leadService = {
  getAllLeads: async (): Promise<Lead[]> => {
    const response = await api.get('/leads');
    return response.data.data;
  },

  getLeadById: async (id: string): Promise<Lead> => {
    const response = await api.get(`/leads/${id}`);
    return response.data.data;
  },

  getLeadsByAgent: async (agentId: string): Promise<Lead[]> => {
    const response = await api.get(`/leads/agent/${agentId}`);
    return response.data.data;
  },

  createLead: async (data: Omit<Lead, 'id' | 'submittedAt' | 'convertedOrderId'>): Promise<Lead> => {
    const response = await api.post('/leads', data);
    return response.data.data;
  },

  convertLead: async (leadId: string, orderId: string): Promise<Lead> => {
    const response = await api.put(`/leads/${leadId}/convert`, null, {
      params: { orderId },
    });
    return response.data.data;
  },
};
