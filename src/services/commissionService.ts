import api from './api';
import { toPageResponse, type PageResponse } from '../lib/pageResponse';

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
  /** The payout statement it is on, if any. */
  payoutId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `toPay` takes off what agents owe from returns, for commissions that are ready to pay. */
export interface StageTotal { status: CommissionStatus; count: number; amount: number; toPay: number }
export type StageTotals = Record<CommissionStatus, StageTotal>;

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

  /** What is waiting to be paid to the signed-in agent. */
  getMyPendingPayment: async (): Promise<PendingPaymentResponse> => {
    const response = await api.get<ApiResponse<PendingPaymentResponse>>('/commissions/my/pending-payment');
    return response.data.data!;
  },

  /** One page of an agent's commissions; without an id, the signed-in agent's own. */
  getAgentPage: async (agentId: string | null, page: number, size: number): Promise<PageResponse<CommissionResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<CommissionResponse>>>(
      agentId ? `/commissions/agent/${agentId}/paginated` : '/commissions/my/paginated', { params: { page, size, sort: 'calculatedAt,desc' } });
    return toPageResponse(response.data.data);
  },

  /** One page of every agent's commissions at a stage. */
  getStatusPage: async (status: CommissionStatus, page: number, size: number, sort: string): Promise<PageResponse<CommissionResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<CommissionResponse>>>('/commissions', { params: { status, page, size, sort } });
    return toPageResponse(response.data.data);
  },

  /** Count and money at every stage: over all agents, one agent, or (`mine`) the signed-in one. */
  getStageTotals: async (of?: { agentId?: string; mine?: boolean }): Promise<StageTotals> => {
    const response = await api.get<ApiResponse<StageTotal[]>>(of?.mine ? '/commissions/my/stage-totals' : '/commissions/stage-totals',
      { params: { agentId: of?.agentId } });
    return Object.fromEntries((response.data.data ?? []).map(t => [t.status, t])) as StageTotals;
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
