import api from './api';

export type AlertType =
  | 'AGENT_APPROVED'
  | 'AGENT_REJECTED'
  | 'AGENT_ACTIVATED'
  | 'AGENT_DEACTIVATED'
  | 'ORDER_CREATED'
  | 'ORDER_STATUS_CHANGED'
  | 'ORDER_CANCELLED'
  | 'COMMISSION_LOCKED'
  | 'COMMISSION_PAYABLE'
  | 'COMMISSION_PAID'
  | 'COMMISSION_REVERSED'
  | 'REMINDER_DUE';

export interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  referenceType: 'order' | 'agent' | 'commission' | 'reminder';
  referenceId: string;
  isRead: boolean;
  createdAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

interface PaginatedData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

interface UnreadCountData {
  count: number;
}

export const alertService = {
  getAlerts: async (page = 0, size = 10): Promise<Alert[]> => {
    const response = await api.get<ApiResponse<PaginatedData<Alert>>>('/alerts', {
      params: { page, size },
    });
    return response.data.data?.content ?? [];
  },

  getUnreadCount: async (): Promise<number> => {
    const response = await api.get<ApiResponse<UnreadCountData>>('/alerts/unread-count');
    return response.data.data?.count ?? 0;
  },

  markAsRead: async (id: string): Promise<void> => {
    await api.patch(`/alerts/${id}/read`);
  },

  markAllAsRead: async (): Promise<void> => {
    await api.patch('/alerts/read-all');
  },
};

export default alertService;
