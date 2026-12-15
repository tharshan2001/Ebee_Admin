import api from './api'
import type { SendMessageRequest, SentMessagesResponse, MessageDetail, SendMessageResponse, InboxResponse, InboxMail, Mailbox, SendMailRequest, SendMailResult } from '@/types/messaging'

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

  getInbox: async (page = 0, size = 10, unread = false, box: Mailbox = 'inbox'): Promise<InboxResponse> => {
    const response = await api.get<ApiResponse<InboxResponse>>('/inbox', {
      params: { page, size, unread, box },
    })
    return response.data.data!
  },

  getInboxMail: async (uid: number, box: Mailbox = 'inbox'): Promise<InboxMail> => {
    const response = await api.get<ApiResponse<InboxMail>>(`/inbox/${uid}`, { params: { box } })
    return response.data.data!
  },

  /** The first words of each listed mail, by uid. Asked for after the list loads, as it is slower than the list. */
  getInboxPreviews: async (uids: number[], box: Mailbox = 'inbox'): Promise<Record<string, string>> => {
    const response = await api.get<ApiResponse<Record<string, string>>>('/inbox/previews', {
      params: { box, uids: uids.join(',') },
    })
    return response.data.data ?? {}
  },

  sendMail: async (data: SendMailRequest): Promise<SendMailResult> => {
    const response = await api.post<ApiResponse<SendMailResult>>('/inbox/send', data)
    return response.data.data!
  },
}
