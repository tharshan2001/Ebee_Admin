import api from './api';

export type CommissionStatus = 'CALCULATED' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'REJECTED' | 'CANCELLED';

export interface CommissionCalculateRequest {
  orderId: string;
}

export interface CommissionResponse {
  id: string;
  agentId: string;
  agentName: string;
  agentCode: string;
  orderId: string;
  orderNumber: string;
  orderAmount: number;
  agentTotalSales?: number;
  commissionRate: number;
  commissionAmount: number;
  status: CommissionStatus;
  calculatedAt: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  notes: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const commissionService = {
  calculateCommission: async (data: CommissionCalculateRequest): Promise<CommissionResponse> => {
    const response = await api.post<ApiResponse<CommissionResponse>>('/commissions/calculate', data);
    return response.data.data!;
  },

  approveCommission: async (id: string): Promise<CommissionResponse> => {
    const response = await api.put<ApiResponse<CommissionResponse>>(`/commissions/${id}/approve`);
    return response.data.data!;
  },

  markAsProcessing: async (id: string): Promise<CommissionResponse> => {
    const response = await api.put<ApiResponse<CommissionResponse>>(`/commissions/${id}/process`);
    return response.data.data!;
  },

  markAsPaid: async (id: string): Promise<CommissionResponse> => {
    const response = await api.put<ApiResponse<CommissionResponse>>(`/commissions/${id}/pay`);
    return response.data.data!;
  },

  rejectCommission: async (id: string, reason: string): Promise<CommissionResponse> => {
    const response = await api.put<ApiResponse<CommissionResponse>>(`/commissions/${id}/reject`, null, {
      params: { reason },
    });
    return response.data.data!;
  },

  getCommissionsByAgent: async (agentId: string): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<CommissionResponse[]>>(`/commissions/agent/${agentId}`);
    return response.data.data ?? [];
  },

  getAllCommissions: async (): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<CommissionResponse[]>>('/commissions');
    return response.data.data ?? [];
  },

  getCommissionsByStatus: async (status: CommissionStatus): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<CommissionResponse[]>>(`/commissions/status/${status}`);
    return response.data.data ?? [];
  },

  getCommissionById: async (id: string): Promise<CommissionResponse> => {
    const response = await api.get<ApiResponse<CommissionResponse>>(`/commissions/${id}`);
    return response.data.data!;
  },
};

export default commissionService;
