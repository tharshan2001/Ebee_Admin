import api from './api';

export interface AuditLogEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  performedBy: string;
  performedByEmail: string;
  performedByRole: string;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLogPage {
  content: AuditLogEntry[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  action?: string;
  performedBy?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  size?: number;
}

export const auditLogService = {
  list: async (filters?: AuditLogFilters): Promise<AuditLogPage> => {
    const params: Record<string, string | number> = {};
    if (filters) {
      if (filters.entityType) params.entityType = filters.entityType;
      if (filters.entityId) params.entityId = filters.entityId;
      if (filters.action) params.action = filters.action;
      if (filters.performedBy) params.performedBy = filters.performedBy;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.page !== undefined) params.page = filters.page;
      if (filters.size !== undefined) params.size = filters.size;
    }
    const response = await api.get('/admin/audit-logs', { params });
    return response.data.data;
  },
};
