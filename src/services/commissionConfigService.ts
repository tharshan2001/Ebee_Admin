import api from './api';

export interface CommissionConfigRequest {
  name: string;
  tier: 'default' | 'performance' | 'custom';
  rate: number;
  minOrders?: number;
  isActive?: boolean;
}

export interface CommissionConfigResponse {
  id: string;
  name: string;
  tier: string;
  rate: number;
  minOrders: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const commissionConfigService = {
  createConfig: async (data: CommissionConfigRequest): Promise<CommissionConfigResponse> => {
    const response = await api.post('/commission-configs', data);
    return response.data.data;
  },

  updateConfig: async (id: string, data: CommissionConfigRequest): Promise<CommissionConfigResponse> => {
    const response = await api.patch(`/commission-configs/${id}`, data);
    return response.data.data;
  },

  deleteConfig: async (id: string): Promise<void> => {
    await api.delete(`/commission-configs/${id}`);
  },

  getConfigById: async (id: string): Promise<CommissionConfigResponse> => {
    const response = await api.get(`/commission-configs/${id}`);
    return response.data.data;
  },

  getAllConfigs: async (): Promise<CommissionConfigResponse[]> => {
    const response = await api.get('/commission-configs');
    return response.data.data;
  },

  getActiveConfigs: async (): Promise<CommissionConfigResponse[]> => {
    const response = await api.get('/commission-configs/active');
    return response.data.data;
  },
};
