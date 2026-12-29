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
  generic: boolean;
}

export interface AuditLogPage {
  content: AuditLogEntry[];
  totalElements: number;
  totalPages: number;
  /** This page, from 0. */
  number: number;
  size: number;
}

export interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  action?: string;
  performedBy?: string;
  startDate?: string;
  endDate?: string;
  category?: string;
  search?: string;
  includeGeneric?: boolean;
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
      if (filters.category) params.category = filters.category;
      if (filters.search) params.search = filters.search;
      if (filters.includeGeneric !== undefined) params.includeGeneric = String(filters.includeGeneric);
      if (filters.page !== undefined) params.page = filters.page;
      if (filters.size !== undefined) params.size = filters.size;
    }
    const response = await api.get('/admin/audit-logs', { params });
    return response.data.data;
  },
};
