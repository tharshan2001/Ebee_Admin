import api from './api';

export type CommissionType = 'DEFAULT' | 'PERFORMANCE';

export interface CommissionConfigRequest {
  name: string;
  commissionRate: number;
  type: CommissionType;
  minAmount?: number;
  maxAmount?: number | null;
  appliesTo: string;
  isActive?: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

export interface CommissionConfigResponse {
  id: string;
  name: string;
  commissionRate: number;
  type: CommissionType;
  minAmount: number;
  maxAmount: number | null;
  appliesTo: string;
  /** Days a commission is held after delivery before it is ready to pay. */
  holdDays: number;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const commissionConfigService = {
  upsertDefaultConfig: async (data: { commissionRate?: number; holdDays?: number }): Promise<CommissionConfigResponse> => {
    const response = await api.put<ApiResponse<CommissionConfigResponse>>('/commission-configs/default', data);
    return response.data.data!;
  },

  createConfig: async (data: CommissionConfigRequest): Promise<CommissionConfigResponse> => {
    const response = await api.post<ApiResponse<CommissionConfigResponse>>('/commission-configs', data);
    return response.data.data!;
  },

  updateConfig: async (id: string, data: Partial<CommissionConfigRequest>): Promise<CommissionConfigResponse> => {
    const response = await api.patch<ApiResponse<CommissionConfigResponse>>(`/commission-configs/${id}`, data);
    return response.data.data!;
  },

  deleteConfig: async (id: string): Promise<void> => {
    await api.delete(`/commission-configs/${id}`);
  },

  getConfigById: async (id: string): Promise<CommissionConfigResponse> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse>>(`/commission-configs/${id}`);
    return response.data.data!;
  },

  getAllConfigs: async (): Promise<CommissionConfigResponse[]> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse[]>>('/commission-configs');
    return response.data.data ?? [];
  },

  getActiveConfigs: async (): Promise<CommissionConfigResponse[]> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse[]>>('/commission-configs/active');
    return response.data.data ?? [];
  },

  getDefaultConfig: async (): Promise<CommissionConfigResponse> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse>>('/commission-configs/default');
    return response.data.data!;
  },

  getConfigsByType: async (type: CommissionType): Promise<CommissionConfigResponse[]> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse[]>>(`/commission-configs/type/${type}`);
    return response.data.data ?? [];
  },

  getActiveConfigsByType: async (type: CommissionType): Promise<CommissionConfigResponse[]> => {
    const response = await api.get<ApiResponse<CommissionConfigResponse[]>>(`/commission-configs/type/${type}/active`);
    return response.data.data ?? [];
  },
};

export default commissionConfigService;
