import api from './api';

export interface AddressRequest {
  street?: string;
  city?: string;
  district?: string;
  postalCode?: string;
}

export interface AddressResponse {
  id: string;
  street: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
}

export interface CustomerRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  address: AddressRequest;
}

export interface CustomerUpdateRequest {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  email?: string;
  address?: AddressRequest | null;
}

export interface CustomerResponse {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string | null;
  totalOrders: number;
  address: AddressResponse | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const customerService = {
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

  getAllCustomers: async (): Promise<CustomerResponse[]> => {
    const response = await api.get<ApiResponse<CustomerResponse[]>>('/customers');
    return response.data.data ?? [];
  },
};

export default customerService;
