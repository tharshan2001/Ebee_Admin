import api from './api';
import type { Agent } from '../types';

export interface AgentRequest {
  userId: string;
  agentCode: string;
  phoneNumber: string;
  commissionRate: number;
  nicNumber: string;
  bankAccountNumber: string;
  bankName: string;
  branchName: string;
}

export interface AgentUpdateRequest {
  phoneNumber?: string;
  commissionRate?: number;
  bankAccountNumber?: string;
  bankName?: string;
  branchName?: string;
}

export interface AgentResponse {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  agentCode: string;
  phoneNumber: string;
  commissionRate: number;
  totalSales: number;
  totalCommission: number;
  isActive: boolean;
  nicNumber: string;
  nicDocumentUrl?: string;
  nicDocumentName?: string;
  bankPassbookDocumentUrl?: string;
  bankPassbookDocumentName?: string;
  bankAccountNumber: string;
  bankName: string;
  bankBranch: string;
  createdAt: string;
  updatedAt: string;
}

export const agentService = {
  createAgent: async (data: AgentRequest, nicDocument?: File, bankPassbook?: File): Promise<AgentResponse> => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      formData.append(key, String(value));
    });
    if (nicDocument) formData.append('nicDocument', nicDocument);
    if (bankPassbook) formData.append('bankPassbook', bankPassbook);

    const response = await api.post('/agents', formData);
    return response.data.data;
  },

  getAgentById: async (id: string): Promise<AgentResponse> => {
    const response = await api.get(`/agents/${id}`);
    return response.data.data;
  },

  getAgentByUserId: async (userId: string): Promise<AgentResponse> => {
    const response = await api.get(`/agents/user/${userId}`);
    return response.data.data;
  },

  getAllAgents: async (): Promise<AgentResponse[]> => {
    const response = await api.get('/agents');
    return response.data.data;
  },

  getAgentByCode: async (agentCode: string): Promise<AgentResponse> => {
    const response = await api.get(`/agents/code/${agentCode}`);
    return response.data.data;
  },

  updateAgent: async (id: string, data: AgentUpdateRequest, nicDocument?: File, bankPassbook?: File): Promise<AgentResponse> => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.append(key, String(value));
    });
    if (nicDocument) formData.append('nicDocument', nicDocument);
    if (bankPassbook) formData.append('bankPassbook', bankPassbook);

    const response = await api.patch(`/agents/${id}`, formData);
    return response.data.data;
  },

  deleteAgent: async (id: string): Promise<void> => {
    await api.delete(`/agents/${id}`);
  },

  updateCommissionRate: async (id: string, commissionRate: number): Promise<AgentResponse> => {
    const response = await api.patch(`/agents/${id}/commission-rate`, null, {
      params: { commissionRate },
    });
    return response.data.data;
  },
};
