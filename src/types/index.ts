export interface Payout {
  id: string;
  agentId: string;
  agentName: string;
  totalAmount: number;
  commissionIds: string[];
  paidAt?: string;
  pdfUrl?: string;
  status: 'pending' | 'processed';
}

export interface Lead {
  id: string;
  agentId: string;
  agentName: string;
  customerName: string;
  phone: string;
  email?: string;
  productInterest: string;
  note?: string;
  submittedAt: string;
}

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'AGENT' | 'DRIVER';

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface UserProfileResponse extends UserResponse {
  totalOrders?: number;
  totalCommission?: number;
}

export interface Product {
  id: string;
  name: string;
  itemCode: string;
  category: string;
  price: number;
  costPrice: number;
  quantityInStock: number;
  description?: string;
  reorderLevel?: number;
  imageUrls: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentApplicationResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentApplicationRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface ProductRequest {
  name: string;
  itemCode: string;
  category: string;
  price: number;
  costPrice: number;
  quantityInStock: number;
  description?: string;
  reorderLevel?: number;
  images?: File[];
}
