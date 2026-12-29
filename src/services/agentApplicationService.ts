import api from './api'
import type { PageResponse } from '../lib/pageResponse'
import type { AgentApplicationResponse, AgentApplicationRequest } from '../types'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

export const agentApplicationService = {
  getPage: async (page: number, size: number, search?: string): Promise<PageResponse<AgentApplicationResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<AgentApplicationResponse>>>('/agent-applications/page', { params: { page, size, search } })
    return response.data.data!
  },

  getById: async (id: string): Promise<AgentApplicationResponse> => {
    const response = await api.get<ApiResponse<AgentApplicationResponse>>(`/agent-applications/${id}`)
    return response.data.data!
  },

  create: async (data: AgentApplicationRequest): Promise<AgentApplicationResponse> => {
    const response = await api.post<ApiResponse<AgentApplicationResponse>>('/agent-applications', data)
    return response.data.data!
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/agent-applications/${id}`)
  },
}
