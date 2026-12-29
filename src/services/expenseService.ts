import api from './api';
import type { AxiosProgressEvent } from 'axios';

export type ExpenseCategory = 'PETROL' | 'MILEAGE' | 'TRAVEL' | 'OFFICE_SUPPLIES' | 'UTILITIES' | 'MAINTENANCE' | 'PARKING' | 'TOLL' | 'OTHER' | 'DISCOUNT';

export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface ExpenseResponse {
  id: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  receiptUrl: string | null;
  dateIncurred: string;
  /** Set on MILEAGE claims only. */
  distanceKm: number | null;
  status: ExpenseStatus;
  createdById: string;
  createdByEmail: string;
  createdByName: string;
  driverId: string | null;
  driverName: string | null;
  /** The order fields are set on a DISCOUNT only. */
  orderId: string | null;
  orderNumber: string | null;
  orderStatus: string | null;
  customerName: string | null;
  orderTotal: number | null;
  /** Money received on the order, without its discount. */
  orderPaid: number | null;
  orderDiscount: number | null;
  orderOutstanding: number | null;
  /** Why the discount was given, or taken back. */
  discountNote: string | null;
  /** What still counts of a discount after the parts taken back. */
  discountLeft: number | null;
  /** Set when this takes back (part of) the discount with this id; the amount is then negative. */
  correctsId: string | null;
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
  tripId?: string | null;
  /** Required (positive) for MILEAGE, rejected for every other category. */
  distanceKm?: number;
  /** Admins only: the account it was paid from (the default for expenses when omitted). */
  accountId?: string;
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

/** The categories someone can file by hand. DISCOUNT is only made by giving a discount on an order. */
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'PETROL',
  'MILEAGE',
  'TRAVEL',
  'OFFICE_SUPPLIES',
  'UTILITIES',
  'MAINTENANCE',
  'PARKING',
  'TOLL',
  'OTHER',
];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  PETROL: 'Petrol',
  MILEAGE: 'Mileage',
  TRAVEL: 'Travel',
  OFFICE_SUPPLIES: 'Office Supplies',
  UTILITIES: 'Utilities',
  MAINTENANCE: 'Maintenance',
  PARKING: 'Parking',
  TOLL: 'Toll',
  OTHER: 'Other',
  DISCOUNT: 'Discount',
};

export interface ExpenseSummary {
  pendingCount: number;
  pendingAmount: number;
  approvedThisMonth: number;
  approvedLastMonth: number;
}

export interface ExpenseQuery {
  page: number;
  size: number;
  status?: ExpenseStatus;
  category?: ExpenseCategory;
  search?: string;
  /** By date incurred, oldest first (admin only). */
  oldestFirst?: boolean;
}

export const expenseService = {
  /** One page, filtered on the server; `mine` limits it to the signed-in user's own. */
  search: async (query: ExpenseQuery, mine: boolean): Promise<PageResponse<ExpenseResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<ExpenseResponse>>>(mine ? '/expenses/my/page' : '/expenses', { params: query });
    return response.data.data!;
  },

  getSummary: async (): Promise<ExpenseSummary> => {
    const response = await api.get<ApiResponse<ExpenseSummary>>('/expenses/summary');
    return response.data.data!;
  },

  getAllExpenses: async (page = 0, size = 20, status?: ExpenseStatus): Promise<PageResponse<ExpenseResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<ExpenseResponse>>>('/expenses', {
      params: { page, size, status },
    });
    return response.data.data!;
  },

  getMyExpenses: async (): Promise<ExpenseResponse[]> => {
    const response = await api.get<ApiResponse<ExpenseResponse[]>>('/expenses/my');
    return response.data.data ?? [];
  },

  getExpenseById: async (id: string): Promise<ExpenseResponse> => {
    const response = await api.get<ApiResponse<ExpenseResponse>>(`/expenses/${id}`);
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
    const response = await api.post<ApiResponse<ExpenseResponse>>('/expenses', formData, {
      onUploadProgress: onProgress,
    });
    return response.data.data!;
  },

  /** Approve, paying from `accountId` (or the default expense account when omitted). */
  approveExpense: async (id: string, accountId?: string): Promise<ExpenseResponse> => {
    const response = await api.put<ApiResponse<ExpenseResponse>>(`/expenses/${id}/approve`, null, {
      params: { accountId },
    });
    return response.data.data!;
  },

  /** Take back an approved expense; the money returns to the account it left. A reason is required. */
  cancelExpense: async (id: string, reason: string): Promise<ExpenseResponse> => {
    const response = await api.put<ApiResponse<ExpenseResponse>>(`/expenses/${id}/cancel`, null, {
      params: { reason },
    });
    return response.data.data!;
  },

  rejectExpense: async (id: string, reason?: string): Promise<ExpenseResponse> => {
    const response = await api.put<ApiResponse<ExpenseResponse>>(`/expenses/${id}/reject`, null, {
      params: { reason },
    });
    return response.data.data!;
  },

};

export default expenseService;
