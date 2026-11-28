import api from './api';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

// Period Types
export interface AccountingPeriod {
  id: string;
  month: number;
  year: number;
  status: 'OPEN' | 'CLOSED' | 'ARCHIVED';
  openedAt: string | null;
  closedAt: string | null;
}

/** One month's postings by kind, and its status history (GET /accounting/periods/{id}/summary). */
export interface PeriodSummary {
  period: AccountingPeriod;
  postingCount: number;
  lines: { referenceType: string | null; transactionType: string; count: number; debit: number; credit: number }[];
  history: { previousStatus: AccountingPeriod['status'] | null; newStatus: AccountingPeriod['status']; changedAt: string; changedByName: string | null; reason: string | null }[];
}

export interface PeriodActionRequest {
  periodId: string;
  reason: string;
}

// Ledger Types
export interface TrialBalanceLedgerEntry {
  entityId: string;
  entityCode: string | null;
  entityName: string | null;
  transactionType: string | null;
  debit: number;
  credit: number;
  balance: number;
  balanceType: string | null;
  description: string | null;
  createdAt: string | null;
}

// Trial Balance Types
export interface TrialBalanceTotals {
  totalDebit: number;
  totalCredit: number;
  totalCustomerBalance: number;
  totalSupplierBalance: number;
  totalAgentBalance: number;
}

export interface TrialBalanceResponse {
  generatedAt: string;
  period: {
    month: number;
    year: number;
    status: string;
  };
  customerLedgers: TrialBalanceLedgerEntry[];
  supplierLedgers: TrialBalanceLedgerEntry[];
  agentLedgers: TrialBalanceLedgerEntry[];
  totals: TrialBalanceTotals;
}

// Aging Report Types
export interface AgingBucket {
  customerId: string;
  customerCode: string;
  customerName: string;
  phoneNumber: string;
  current: number;
  days30: number;
  days60: number;
  days90: number;
  days90Plus: number;
  totalOutstanding: number;
  oldestInvoiceDate: string | null;
  daysOutstanding: number;
}

export interface AgingSummary {
  totalOutstanding: number;
  current: number;
  days30: number;
  days60: number;
  days90: number;
  days90Plus: number;
  totalCustomers: number;
}

export interface AgingReportResponse {
  /** Set when a page was asked for. */
  pageNumber?: number | null;
  totalPages?: number | null;
  totalBuckets?: number | null;
  over90Count?: number | null;
  generatedAt: string;
  summary: AgingSummary;
  customerBuckets: AgingBucket[];
}

// Reports Summary Types
export interface ReportSummaryResponse {
  period: {
    start: string;
    end: string;
  };
  sales: {
    totalRevenue: number;
    totalOrders: number;
    averageOrderValue: number;
    totalCommission: number;
    ordersToday: number;
    ordersYesterday: number;
    deliveriesToday: number;
    previousPeriod: {
      revenueChange: number;
      revenueChangePercent: number;
      ordersChange: number;
      ordersChangePercent: number;
    };
  };
  finance: {
    collectedRevenue: number;
    outstandingRevenue: number;
    totalExpenses: number;
    netProfit: number;
    expenseByCategory: {
      category: string;
      amount: number;
    }[];
  };
  dashboard: {
    activeAgents: number;
    activeCustomers: number;
    lowStockProducts: number;
  };
}

export type LedgerBook = 'customer' | 'supplier' | 'agent';
export interface LedgerRow {
  id: string;
  createdAt: string;
  code: string | null;
  name: string | null;
  transactionType: string | null;
  description: string | null;
  debit: number;
  credit: number;
  /** This party's balance after the entry. */
  balance: number;
}
export interface LedgerPage {
  page: { content: LedgerRow[]; totalElements: number; totalPages: number };
  customerBalance: number;
  supplierBalance: number;
  agentBalance: number;
}

export const accountingService = {
  /** One page of a party ledger, newest first. */
  getLedger: async (params: { book: LedgerBook; search?: string; page: number; size: number }): Promise<LedgerPage> => {
    const response = await api.get<ApiResponse<LedgerPage>>('/reports/ledgers', { params });
    return response.data.data!;
  },

  // Period Management
  getPeriods: async (): Promise<AccountingPeriod[]> => {
    const response = await api.get<ApiResponse<AccountingPeriod[]>>('/accounting/periods');
    return response.data.data ?? [];
  },

  getPeriodsByYear: async (year: number): Promise<AccountingPeriod[]> => {
    const response = await api.get<ApiResponse<AccountingPeriod[]>>(`/accounting/periods/year/${year}`);
    return response.data.data ?? [];
  },

  getPeriodSummary: async (id: string): Promise<PeriodSummary> => {
    const response = await api.get<ApiResponse<PeriodSummary>>(`/accounting/periods/${id}/summary`);
    return response.data.data!;
  },

  getOpenPeriods: async (): Promise<AccountingPeriod[]> => {
    const response = await api.get<ApiResponse<AccountingPeriod[]>>('/accounting/periods/open');
    return response.data.data ?? [];
  },

  getPeriod: async (month: number, year: number): Promise<AccountingPeriod | null> => {
    const response = await api.get<ApiResponse<AccountingPeriod>>(`/accounting/periods/month/${month}/year/${year}`);
    return response.data.data;
  },

  openPeriod: async (year: number, month: number): Promise<AccountingPeriod> => {
    const response = await api.post<ApiResponse<AccountingPeriod>>('/accounting/periods/open', null, { params: { year, month } });
    return response.data.data!;
  },

  closePeriod: async (request: PeriodActionRequest): Promise<AccountingPeriod> => {
    const response = await api.post<ApiResponse<AccountingPeriod>>('/accounting/periods/close', request);
    return response.data.data!;
  },

  reopenPeriod: async (request: PeriodActionRequest): Promise<AccountingPeriod> => {
    const response = await api.post<ApiResponse<AccountingPeriod>>('/accounting/periods/reopen', request);
    return response.data.data!;
  },

  archivePeriod: async (request: PeriodActionRequest): Promise<AccountingPeriod> => {
    const response = await api.post<ApiResponse<AccountingPeriod>>('/accounting/periods/archive', request);
    return response.data.data!;
  },

  // Reports
  getSummary: async (startDate?: string, endDate?: string): Promise<ReportSummaryResponse> => {
    const response = await api.get<ApiResponse<ReportSummaryResponse>>('/reports/summary', {
      params: { startDate, endDate },
    });
    return response.data.data!;
  },

  getTrialBalance: async (): Promise<TrialBalanceResponse> => {
    const response = await api.get<ApiResponse<TrialBalanceResponse>>('/reports/trial-balance');
    return response.data.data!;
  },

  getAgingReport: async (params?: { page: number; size: number }): Promise<AgingReportResponse> => {
    const response = await api.get<ApiResponse<AgingReportResponse>>('/reports/aging', { params });
    return response.data.data!;
  },

  // Ledger Balances
  getCustomerBalance: async (customerId: string): Promise<number> => {
    const response = await api.get<ApiResponse<number>>(`/accounting/ledger/customer/${customerId}/balance`);
    return response.data.data ?? 0;
  },

  getSupplierBalance: async (supplierId: string): Promise<number> => {
    const response = await api.get<ApiResponse<number>>(`/accounting/ledger/supplier/${supplierId}/balance`);
    return response.data.data ?? 0;
  },

  getAgentBalance: async (agentId: string): Promise<number> => {
    const response = await api.get<ApiResponse<number>>(`/accounting/ledger/agent/${agentId}/balance`);
    return response.data.data ?? 0;
  },
};

export default accountingService;
