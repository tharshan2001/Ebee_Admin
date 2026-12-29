import type { MoneyDetailsPayload } from '@/hooks/useMoneyDetails'
import api from './api';
import { fetchAllPages, toPageResponse } from '../lib/pageResponse';

export interface AddressRequest {
  street?: string;
  addressLine2?: string;
  city?: string;
  district: string;
  postalCode?: string;
  country?: string;
}

export interface AddressResponse {
  id: string;
  street: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
  country: string | null;
}

export interface CustomerRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  phoneNumber2?: string;
  email?: string;
  bookNo?: string;
  vatNumber?: string;
  address: AddressRequest;
}

export interface CustomerUpdateRequest {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  /** "" removes it. */
  phoneNumber2?: string;
  email?: string;
  clearEmail?: boolean;
  /** "" removes it. */
  bookNo?: string;
  /** "" removes it. */
  vatNumber?: string;
  address?: AddressRequest | null;
}

export interface CustomerResponse {
  id: string;
  customerCode: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  phoneNumber2?: string | null;
  email: string | null;
  bookNo: string | null;
  vatNumber?: string | null;
  totalOrders: number;
  creditLimit: number;
  outstandingBalance: number;
  advanceBalance: number;
  /** Price group the customer buys at (e.g. Wholesale); null = normal prices. */
  priceGroupId?: string | null;
  address: AddressResponse | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface CustomerBalancePage {
  page: PageResponse<CustomerResponse>;
  count: number;
  totalOutstanding: number;
  totalAdvance: number;
}

export interface CustomerLocation {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  source: 'CUSTOMER' | 'DRIVER' | null;
  locatedAt: string | null;
}

export const customerService = {
  getLocation: async (id: string): Promise<CustomerLocation> => {
    const response = await api.get<ApiResponse<CustomerLocation>>(`/customers/${id}/location`);
    return response.data.data!;
  },

  /** One page of customers who owe ("dues") or hold an advance; totals cover the whole view. */
  getBalances: async (params: { view: 'dues' | 'advance'; withAdvance?: boolean; search?: string; page: number; size: number }): Promise<CustomerBalancePage> => {
    const response = await api.get<ApiResponse<CustomerBalancePage>>('/customers/balances', { params });
    return response.data.data!;
  },

  createCustomer: async (data: CustomerRequest): Promise<CustomerResponse> => {
    const response = await api.post<ApiResponse<CustomerResponse>>('/customers', data);
    return response.data.data!;
  },

  updateCustomer: async (id: string, data: CustomerUpdateRequest): Promise<CustomerResponse> => {
    const response = await api.put<ApiResponse<CustomerResponse>>(`/customers/${id}`, data);
    return response.data.data!;
  },

  getCustomerById: async (id: string): Promise<CustomerResponse> => {
    const response = await api.get<ApiResponse<CustomerResponse>>(`/customers/${id}`);
    return response.data.data!;
  },

  getCustomerByPhone: async (phoneNumber: string): Promise<CustomerResponse> => {
    const encoded = encodeURIComponent(phoneNumber);
    const response = await api.get<ApiResponse<CustomerResponse>>(`/customers/phone/${encoded}`);
    return response.data.data!;
  },

  searchCustomers: async (q: string): Promise<CustomerResponse[]> => {
    const response = await api.get<ApiResponse<CustomerResponse[]>>(`/customers/search?q=${encodeURIComponent(q)}`);
    return response.data.data ?? [];
  },

  getAllCustomers: async (params?: { page?: number; size?: number; sort?: string; search?: string }): Promise<CustomerResponse[]> => {
    const fetchPage = async (page: number, size: number) => {
      const queryParams = new URLSearchParams();
      queryParams.set('page', String(page));
      queryParams.set('size', String(size));
      if (params?.sort) queryParams.set('sort', params.sort);
      if (params?.search) queryParams.set('search', params.search);
      const response = await api.get<ApiResponse<PageResponse<CustomerResponse> | CustomerResponse[]>>(`/customers?${queryParams.toString()}`);
      return toPageResponse(response.data.data);
    };
    // A caller that asks for a page gets that page. Without one, every customer is returned,
    // 200 at a time (the server's page limit), so counts and lists cover the whole book.
    if (params?.size || params?.page !== undefined) {
      return (await fetchPage(params.page ?? 0, params.size ?? 100)).content;
    }
    return fetchAllPages(fetchPage);
  },

  /** How many customers the signed-in user can see, and how many of them have bought. */
  getCounts: async (): Promise<{ total: number; withOrders: number; withoutOrders: number }> => {
    const response = await api.get<ApiResponse<{ total: number; withOrders: number; withoutOrders: number }>>('/customers/counts');
    return response.data.data!;
  },

  getAllCustomersPaginated: async (params?: { page?: number; size?: number; sort?: string; search?: string }): Promise<PageResponse<CustomerResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.search) queryParams.set('search', params.search);
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<CustomerResponse> | CustomerResponse[]>>(`/customers${query ? '?' + query : ''}`);
    return toPageResponse(response.data.data);
  },

  withDues: async (): Promise<CustomerResponse[]> => {
    const response = await api.get<ApiResponse<CustomerResponse[]>>('/customers/with-dues');
    return response.data.data ?? [];
  },

  recordCustomerPayment: async (customerId: string, amount: number, details: MoneyDetailsPayload): Promise<CustomerPaymentResponse> => {
    const response = await api.post<ApiResponse<CustomerPaymentResponse>>(`/customers/${customerId}/payment`, { amount, ...details });
    return response.data.data!;
  },

  updateCreditLimit: async (customerId: string, creditLimit: number): Promise<CustomerResponse> => {
    const response = await api.patch<ApiResponse<CustomerResponse>>(`/customers/${customerId}/credit-limit`, { creditLimit });
    return response.data.data!;
  },

  getCustomerBalance: async (customerId: string): Promise<CustomerBalanceResponse> => {
    const response = await api.get<ApiResponse<CustomerBalanceResponse>>(`/customers/${customerId}/balance`);
    return response.data.data!;
  },

  getAdvanceHistory: async (customerId: string, page = 0, size = 20): Promise<PageResponse<AdvanceTransactionResponse>> => {
    const response = await api.get<ApiResponse<PageResponse<AdvanceTransactionResponse>>>(`/customers/${customerId}/advance-history?page=${page}&size=${size}`);
    return response.data.data!;
  },

  getAllAdvanceHistory: (customerId: string): Promise<AdvanceTransactionResponse[]> =>
    fetchAllPages((page, size) => customerService.getAdvanceHistory(customerId, page, size)),

  /** `details` says how the money moved; left empty it is a correction and no account changes. */
  adjustAdvance: async (customerId: string, amount: number, description: string, details: MoneyDetailsPayload = {}): Promise<AdvanceTransactionResponse> => {
    const response = await api.post<ApiResponse<AdvanceTransactionResponse>>(`/customers/${customerId}/adjust-advance`, { amount, description, ...details });
    return response.data.data!;
  },

  adjustOutstanding: async (customerId: string, amount: number, date: string, description: string): Promise<OutstandingAdjustmentResponse> => {
    const response = await api.post<ApiResponse<OutstandingAdjustmentResponse>>(`/customers/${customerId}/adjust-outstanding`, { amount, date, description });
    return response.data.data!;
  },

  getCustomerByBookNo: async (bookNo: string): Promise<CustomerResponse> => {
    const response = await api.get<ApiResponse<CustomerResponse>>(`/customers/book-no/${encodeURIComponent(bookNo)}`);
    return response.data.data!;
  },

  getCustomerLedger: async (
    customerId: string,
    params?: { page?: number; size?: number; entryType?: string; startDate?: string; endDate?: string }
  ): Promise<PageResponse<LedgerEntry>> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.entryType) queryParams.set('entryType', params.entryType);
    if (params?.startDate) queryParams.set('startDate', params.startDate);
    if (params?.endDate) queryParams.set('endDate', params.endDate);
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<LedgerEntry>>>(`/customers/${customerId}/ledger${query ? '?' + query : ''}`);
    return response.data.data!;
  },

  getCustomerLedgerOutstanding: async (customerId: string): Promise<number> => {
    const response = await api.get<ApiResponse<number>>(`/customers/${customerId}/ledger/outstanding`);
    return response.data.data ?? 0;
  },
};

export interface CustomerPaymentResponse {
  customerId: string;
  customerName: string;
  amountPaid: number;
  ordersSettled: number;
  customerRemainingBalance: number;
}

export interface CustomerBalanceResponse {
  customerId: string;
  customerName: string;
  outstandingBalance: number;
  advanceBalance: number;
}

export interface AdvanceTransactionResponse {
  id: string;
  customerId: string;
  orderId: string | null;
  amount: number;
  balanceAfter: number;
  transactionType: 'ADVANCE_CREDIT' | 'ADVANCE_USED' | 'MANUAL_ADJUSTMENT';
  referenceType: 'ORDER_CANCELLED' | 'ORDER_RETURNED' | 'PAYMENT' | 'REFUND' | 'BOUNCED_CHEQUE' | 'ADMIN_ADJUSTMENT' | 'PAID_AHEAD';
  referenceId: string | null;
  description: string;
  createdAt: string;
}

export interface OutstandingAdjustmentResponse {
  customerId: string;
  previousOutstanding: number;
  newOutstanding: number;
  amountAdded: number;
  effectiveDate: string;
  description: string;
}

export interface LedgerEntry {
  id: string;
  entityId: string;
  transactionType: 'INVOICE' | 'PAYMENT' | 'REFUND' | 'ADVANCE' | 'ADJUSTMENT' | 'RETURN_EXCHANGE_CREDIT' | 'CREDIT_NOTE' | 'RETURN_REFUND' | 'DEBIT' | 'CREDIT';
  debit: number;
  credit: number;
  description: string;
  orderId: string | null;
  paymentId: string | null;
  returnId: string | null;
  createdAt: string;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export default customerService;
