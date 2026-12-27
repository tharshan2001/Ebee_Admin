import api from './api';
import { extractContent, toPageResponse, type PageResponse } from '../lib/pageResponse';

export interface SupplierResponse {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  postalCode: string | null;
  district: string | null;
  country: string | null;
  /** The API field is isActive (Java record boolean isActive). */
  isActive: boolean;
  outstandingBalance: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierRequest {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode?: string;
  district?: string;
  country?: string;
}

export interface UpdateSupplierRequest {
  name?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  postalCode?: string;
  district?: string;
  country?: string;
}

export interface SupplierDuesPage {
  page: { content: SupplierResponse[]; totalElements: number; totalPages: number };
  count: number;
  totalOutstanding: number;
  largestName: string | null;
  largestAmount: number;
}

export interface PurchaseOrderOutstanding {
  orderId: string;
  poNumber: string;
  receivedAt: string | null;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
}

export interface SupplierOutstandingOrdersResponse {
  supplierId: string;
  supplierName: string;
  totalOutstanding: number;
  orders: PurchaseOrderOutstanding[];
}

export interface SupplierPaymentResponse {
  supplierId: string;
  supplierName: string;
  amountPaid: number;
  ordersSettled: number;
  remainingOutstanding: number;
}

export interface AdjustOutstandingRequest {
  amount: number;
  date: string;
  description: string;
}

export interface SupplierAdjustmentResponse {
  supplierId: string;
  supplierName: string;
  amountAdjusted: number;
  effectiveDate: string;
  description: string;
  newOutstandingBalance: number;
}

export interface SupplierLedgerEntry {
  id: string;
  supplierId: string;
  purchaseOrderId: string | null;
  supplierPaymentId: string | null;
  transactionType: string;
  debit: number;
  credit: number;
  description: string | null;
  effectiveDate: string | null;
  reference: string | null;
  createdAt: string;
}

export enum PurchasePaymentMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CREDIT = 'CREDIT',
  CARD_PAYMENT = 'CARD_PAYMENT'
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

class SupplierService {
  async getAllSuppliers(params?: { page?: number; size?: number; search?: string }): Promise<PageResponse<SupplierResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.search) queryParams.set('search', params.search);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<SupplierResponse> | SupplierResponse[]>>(`/suppliers${query ? '?' + query : ''}`);
    return toPageResponse(data.data);
  }

  async getAllActiveSuppliers(): Promise<SupplierResponse[]> {
    const MAX_SIZE = 200;
    const { data } = await api.get<ApiResponse<PageResponse<SupplierResponse> | SupplierResponse[]>>(`/suppliers?page=0&size=${MAX_SIZE}`);
    return extractContent(data.data).filter(s => s.isActive);
  }

  async getSupplierById(id: string): Promise<SupplierResponse> {
    const { data } = await api.get<ApiResponse<SupplierResponse>>(`/suppliers/${id}`);
    return data.data!;
  }

  async createSupplier(request: CreateSupplierRequest): Promise<SupplierResponse> {
    const { data } = await api.post<ApiResponse<SupplierResponse>>('/suppliers', request);
    return data.data!;
  }

  async updateSupplier(id: string, request: UpdateSupplierRequest): Promise<SupplierResponse> {
    const { data } = await api.put<ApiResponse<SupplierResponse>>(`/suppliers/${id}`, request);
    return data.data!;
  }

  async searchSuppliers(q: string): Promise<SupplierResponse[]> {
    const { data } = await api.get<ApiResponse<SupplierResponse[]>>(`/suppliers/search?q=${encodeURIComponent(q)}`);
    return data.data ?? [];
  }

  async deactivateSupplier(id: string): Promise<void> {
    await api.patch<ApiResponse<void>>(`/suppliers/${id}/deactivate`);
  }

  async activateSupplier(id: string): Promise<void> {
    await api.patch<ApiResponse<void>>(`/suppliers/${id}/activate`);
  }

  async getDuesPage(params: { search?: string; page: number; size: number }): Promise<SupplierDuesPage> {
    const { data } = await api.get<ApiResponse<SupplierDuesPage>>('/suppliers/dues', { params });
    return data.data!;
  }

  async getSuppliersWithDues(): Promise<SupplierResponse[]> {
    const { data } = await api.get<ApiResponse<SupplierResponse[]>>('/suppliers/with-outstandings');
    return data.data ?? [];
  }

  async getSupplierOutstandingOrders(id: string): Promise<SupplierOutstandingOrdersResponse> {
    const { data } = await api.get<ApiResponse<SupplierOutstandingOrdersResponse>>(`/suppliers/${id}/outstanding-orders`);
    return data.data!;
  }

  async recordSupplierPayment(id: string, amount: number, paymentMethod: PurchasePaymentMethod, description?: string): Promise<SupplierPaymentResponse> {
    const { data } = await api.post<ApiResponse<SupplierPaymentResponse>>(
      `/suppliers/${id}/payments`,
      null,
      {
        params: {
          amount,
          paymentMethod,
          description
        }
      }
    );
    return data.data!;
  }

  async adjustOutstanding(id: string, request: AdjustOutstandingRequest): Promise<SupplierAdjustmentResponse> {
    const { data } = await api.post<ApiResponse<SupplierAdjustmentResponse>>(
      `/suppliers/${id}/adjust-outstanding`,
      request
    );
    return data.data!;
  }

  async getSupplierLedgerEntries(id: string): Promise<SupplierLedgerEntry[]> {
    const { data } = await api.get<ApiResponse<SupplierLedgerEntry[]>>(`/accounting/ledger/supplier/${id}/entries`);
    return data.data ?? [];
  }
}

export const supplierService = new SupplierService();
export default supplierService;
