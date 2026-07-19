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
  active: boolean;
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
    return extractContent(data.data).filter(s => s.active);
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
}

export const supplierService = new SupplierService();
export default supplierService;
