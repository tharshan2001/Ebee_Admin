import api from './api';

export interface CustomerRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
}

export interface CustomerResponse {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string | null;
  totalOrders: number;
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
