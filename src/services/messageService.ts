import api from './api'
import type { SendMessageRequest, SentMessagesResponse, MessageDetail, SendMessageResponse, InboxResponse, InboxMail } from '@/types/messaging'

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

  getInbox: async (page = 0, size = 10, unread = false): Promise<InboxResponse> => {
    const response = await api.get<ApiResponse<InboxResponse>>('/inbox', {
      params: { page, size, unread },
    })
    return response.data.data!
  },

  getInboxMail: async (uid: number): Promise<InboxMail> => {
    const response = await api.get<ApiResponse<InboxMail>>(`/inbox/${uid}`)
    return response.data.data!
  },
}
