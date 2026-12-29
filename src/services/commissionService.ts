import api from './api';
import { extractContent, toPageResponse, type PageResponse } from '../lib/pageResponse';

export type CommissionStatus = 'PENDING' | 'CALCULATED' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'REJECTED' | 'ERROR' | 'CANCELLED';

export interface CommissionCalculateRequest {
  orderId: string;
}

export interface CommissionResponse {
  id: string;
  agentId: string;
  agentName: string;
  /** What the agent owes us from returns; it comes off the next payment. */
  agentOwes?: number | null;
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

export interface PendingPaymentResponse {
  totalAvailable: number;
  processingCount: number;
  commissions: CommissionResponse[];
}

export interface PayBatchRequest {
  commissionIds: string[];
}

export interface PayBatchResponse {
  totalPaid: number;
  commissionsPaid: number;
  remainingAvailable: number;
  paidCommissions: CommissionResponse[];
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

  getPendingPayment: async (agentId: string): Promise<PendingPaymentResponse> => {
    const params = agentId ? { agentId } : undefined;
    const response = await api.get<ApiResponse<PendingPaymentResponse>>('/commissions/pending-payment', { params });
    return response.data.data!;
  },

  payBatch: async (data: PayBatchRequest): Promise<PayBatchResponse> => {
    const response = await api.post<ApiResponse<PayBatchResponse>>('/commissions/pay-batch', data);
    return response.data.data!;
  },

  /** The signed-in agent's own commissions and what is waiting to be paid to them. */
  getMyCommissions: async (): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<CommissionResponse[]>>('/commissions/my');
    return response.data.data ?? [];
  },

  getMyPendingPayment: async (): Promise<PendingPaymentResponse> => {
    const response = await api.get<ApiResponse<PendingPaymentResponse>>('/commissions/my/pending-payment');
    return response.data.data!;
  },

  getCommissionsByAgent: async (agentId: string): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<CommissionResponse[]>>(`/commissions/agent/${agentId}`);
    return response.data.data ?? [];
  },

  getAllCommissions: async (params?: { page?: number; size?: number; sort?: string }): Promise<CommissionResponse[]> => {
    const response = await api.get<ApiResponse<PageResponse<CommissionResponse> | CommissionResponse[]>>('/commissions', {
      params: { ...params, page: params?.page ?? 0, size: params?.size ?? 100 },
    });
    return extractContent(response.data.data);
  },

  getAllCommissionsPaginated: async (params?: { page?: number; size?: number; sort?: string }): Promise<PageResponse<CommissionResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<CommissionResponse> | CommissionResponse[]>>('/commissions', { params });
    return toPageResponse(response.data.data);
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
