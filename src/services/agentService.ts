import api from './api';
import { extractContent, toPageResponse } from '../lib/pageResponse';

export interface AgentRequest {
  email: string;
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode?: string;
  district: string;
  country?: string;
  phoneNumber?: string;
  nicNumber?: string;
  bankAccountNumber?: string;
  bankName?: string;
  bankBranch?: string;
}

export interface AgentUpdateRequest {
  agentCode: string;
  commissionRate: number;
  commissionType?: 'DEFAULT' | 'PERFORMANCE';
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode?: string;
  district: string;
  country?: string;
  phoneNumber?: string;
  nicNumber?: string;
  bankAccountNumber?: string;
  bankName?: string;
  bankBranch?: string;
}

export interface AgentResponse {
  id: string;
  /** Home location: the agent's orders ship from here (null = default location). */
  locationId?: string | null;
  locationName?: string | null;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  agentCode: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  postalCode: string | null;
  district: string;
  country: string | null;
  phoneNumber: string;
  commissionRate: number;
  effectiveCommissionRate?: number;
  commissionType: 'DEFAULT' | 'PERFORMANCE';
  totalSales: number;
  totalCommission: number;
  isActive: boolean;
  userStatus: string;
  nicNumber: string;
  nicDocumentUrl?: string;
  nicDocumentName?: string;
  nicDocumentType?: string;
  bankPassbookDocumentUrl?: string;
  bankPassbookDocumentName?: string;
  bankPassbookDocumentType?: string;
  bankAccountNumber: string;
  bankName: string;
  bankBranch: string;
  createdAt: string;
  updatedAt: string;
  mustChangePassword?: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export const agentService = {
  createAgent: async (data: AgentRequest, nicDocument?: File, bankPassbook?: File): Promise<AgentResponse> => {
    const formData = new FormData();
    formData.append('email', data.email);
    formData.append('firstName', data.firstName);
    formData.append('lastName', data.lastName);
    formData.append('addressLine1', data.addressLine1);
    if (data.addressLine2) formData.append('addressLine2', data.addressLine2);
    formData.append('city', data.city);
    if (data.postalCode) formData.append('postalCode', data.postalCode);
    formData.append('district', data.district);
    if (data.country) formData.append('country', data.country);
    if (data.phoneNumber) formData.append('phoneNumber', data.phoneNumber);
    if (data.nicNumber) formData.append('nicNumber', data.nicNumber);
    if (data.bankAccountNumber) formData.append('bankAccountNumber', data.bankAccountNumber);
    if (data.bankName) formData.append('bankName', data.bankName);
    if (data.bankBranch) formData.append('bankBranch', data.bankBranch);
    if (nicDocument) formData.append('nicDocument', nicDocument);
    if (bankPassbook) formData.append('bankPassbookDocument', bankPassbook);

    const response = await api.post<ApiResponse<AgentResponse>>('/agents', formData);
    const raw = response.data.data as unknown as Record<string, unknown>;
    return {
      ...raw,
      id: raw.agentId,
      fullName: `${raw.firstName} ${raw.lastName}`,
    } as AgentResponse;
  },

  /** The signed-in agent. */
  getMe: async (): Promise<AgentResponse> => {
    const response = await api.get<ApiResponse<AgentResponse>>('/agents/me');
    return response.data.data!;
  },

  getAgentById: async (id: string): Promise<AgentResponse> => {
    const response = await api.get<ApiResponse<AgentResponse>>(`/agents/${id}`);
    return response.data.data!;
  },

  getAgentByUserId: async (userId: string): Promise<AgentResponse> => {
    const response = await api.get<ApiResponse<AgentResponse>>(`/agents/user/${userId}`);
    return response.data.data!;
  },

  getAllAgents: async (params?: { page?: number; size?: number; sort?: string; search?: string }): Promise<AgentResponse[]> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.search) queryParams.set('search', params.search);
    if (!params?.size) queryParams.set('size', '100');
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<AgentResponse> | AgentResponse[]>>(`/agents${query ? '?' + query : ''}`);
    return extractContent(response.data.data);
  },

  getAllAgentsPaginated: async (params?: { page?: number; size?: number; sort?: string; search?: string }): Promise<PageResponse<AgentResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.search) queryParams.set('search', params.search);
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<AgentResponse> | AgentResponse[]>>(`/agents${query ? '?' + query : ''}`);
    return toPageResponse(response.data.data);
  },

  searchAgents: async (q: string): Promise<AgentResponse[]> => {
    const response = await api.get<ApiResponse<AgentResponse[]>>(`/agents/search?q=${encodeURIComponent(q)}`);
    return response.data.data ?? [];
  },

  getAgentByCode: async (agentCode: string): Promise<AgentResponse> => {
    const response = await api.get<ApiResponse<AgentResponse>>(`/agents/code/${agentCode}`);
    return response.data.data!;
  },

  updateAgent: async (id: string, data: AgentUpdateRequest, nicDocument?: File, bankPassbook?: File): Promise<AgentResponse> => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.append(key, String(value));
    });
    if (nicDocument) formData.append('nicDocument', nicDocument);
    if (bankPassbook) formData.append('bankPassbookDocument', bankPassbook);

    const response = await api.patch<ApiResponse<AgentResponse>>(`/agents/${id}`, formData);
    return response.data.data!;
  },

  deleteAgent: async (id: string): Promise<void> => {
    await api.delete(`/agents/${id}`);
  },

  activateAgent: async (id: string): Promise<AgentResponse> => {
    const response = await api.patch<ApiResponse<AgentResponse>>(`/agents/${id}/activate`);
    return response.data.data!;
  },

  deactivateAgent: async (id: string): Promise<AgentResponse> => {
    const response = await api.patch<ApiResponse<AgentResponse>>(`/agents/${id}/deactivate`);
    return response.data.data!;
  },

  updateCommissionRate: async (id: string, commissionRate: number, commissionType?: string): Promise<AgentResponse> => {
    const params: Record<string, string | number> = { commissionRate };
    if (commissionType) params.commissionType = commissionType;
    const response = await api.patch<ApiResponse<AgentResponse>>(`/agents/${id}/commission-rate`, null, { params });
    return response.data.data!;
  },

  resetPassword: async (id: string): Promise<void> => {
    await api.post(`/agents/${id}/reset-password`);
  },
};

export default agentService;
