import api from './api'
import type { SendMessageRequest, SentMessagesResponse, MessageDetail, SendMessageResponse } from '@/types/messaging'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

export const messageService = {
  send: async (data: SendMessageRequest): Promise<SendMessageResponse> => {
    const response = await api.post<ApiResponse<SendMessageResponse>>('/messages', data)
    return response.data.data!
  },

  getSent: async (page = 0, size = 20): Promise<SentMessagesResponse> => {
    const response = await api.get<ApiResponse<SentMessagesResponse>>('/messages/sent', {
      params: { page, size },
    })
    return response.data.data!
  },

  getDetail: async (id: string, page = 0, size = 20): Promise<MessageDetail> => {
    const response = await api.get<ApiResponse<MessageDetail>>(`/messages/${id}`, {
      params: { page, size },
    })
    return response.data.data!
  },
}
