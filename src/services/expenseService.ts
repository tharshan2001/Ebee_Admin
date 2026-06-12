import api from './api';
import type { AxiosProgressEvent } from 'axios';

export type ExpenseCategory = 'TRAVEL' | 'FUEL' | 'OFFICE_SUPPLIES' | 'UTILITIES' | 'MAINTENANCE' | 'OTHER';

export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ExpenseResponse {
  id: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  receiptUrl: string | null;
  dateIncurred: string;
  status: ExpenseStatus;
  createdById: string;
  createdByEmail: string;
  createdByName: string;
  driverId: string | null;
  driverName: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  paidAt: string | null;
  paymentReference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpenseRequest {
  category: ExpenseCategory;
  amount: number;
  description: string;
  dateIncurred: string;
  driverId?: string | null;
}

export interface BudgetResponse {
  id: string;
  category: ExpenseCategory;
  periodStart: string;
  periodEnd: string;
  allocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  utilizationPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBudgetRequest {
  category: ExpenseCategory;
  periodStart: string;
  periodEnd: string;
  allocatedAmount: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

interface PageResponse<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number;
  size: number;
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'TRAVEL',
  'FUEL',
  'OFFICE_SUPPLIES',
  'UTILITIES',
  'MAINTENANCE',
  'OTHER',
];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  TRAVEL: 'Travel',
  FUEL: 'Fuel',
  OFFICE_SUPPLIES: 'Office Supplies',
  UTILITIES: 'Utilities',
  MAINTENANCE: 'Maintenance',
  OTHER: 'Other',
};

export const expenseService = {
  getAllExpenses: async (page = 0, size = 20): Promise<PageResponse<ExpenseResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<ExpenseResponse>>>('/api/expenses', {
      params: { page, size },
    });
    return response.data.data!;
  },

  getMyExpenses: async (): Promise<ExpenseResponse[]> => {
    const response = await api.get<ApiResponse<ExpenseResponse[]>>('/api/expenses/my');
    return response.data.data ?? [];
  },

  getExpenseById: async (id: string): Promise<ExpenseResponse> => {
    const response = await api.get<ApiResponse<ExpenseResponse>>(`/api/expenses/${id}`);
    return response.data.data!;
  },

  createExpense: async (
    data: CreateExpenseRequest,
    receipt?: File,
    onProgress?: (e: AxiosProgressEvent) => void,
  ): Promise<ExpenseResponse> => {
    const formData = new FormData();
    formData.append('expense', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    if (receipt) formData.append('receipt', receipt);
    const response = await api.post<ApiResponse<ExpenseResponse>>('/api/expenses', formData, {
      onUploadProgress: onProgress,
    });
    return response.data.data!;
  },

  approveExpense: async (id: string): Promise<ExpenseResponse> => {
    const response = await api.put<ApiResponse<ExpenseResponse>>(`/api/expenses/${id}/approve`);
    return response.data.data!;
  },

  rejectExpense: async (id: string, reason?: string): Promise<ExpenseResponse> => {
    const response = await api.put<ApiResponse<ExpenseResponse>>(`/api/expenses/${id}/reject`, null, {
      params: { reason },
    });
    return response.data.data!;
  },

  getAllBudgets: async (): Promise<BudgetResponse[]> => {
    const response = await api.get<ApiResponse<BudgetResponse[]>>('/api/expenses/budgets');
    return response.data.data ?? [];
  },

  getBudgetById: async (id: string): Promise<BudgetResponse> => {
    const response = await api.get<ApiResponse<BudgetResponse>>(`/api/expenses/budgets/${id}`);
    return response.data.data!;
  },

  createBudget: async (data: CreateBudgetRequest): Promise<BudgetResponse> => {
    const response = await api.post<ApiResponse<BudgetResponse>>('/api/expenses/budgets', data);
    return response.data.data!;
  },

  updateBudget: async (id: string, data: CreateBudgetRequest): Promise<BudgetResponse> => {
    const response = await api.put<ApiResponse<BudgetResponse>>(`/api/expenses/budgets/${id}`, data);
    return response.data.data!;
  },
};

export default expenseService;
