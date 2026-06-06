export interface Agent {
  id: string;
  name: string;
  code: string;
  email: string;
  phone: string;
  bankInfo: string;
  taxId?: string;
  commissionTier: 'default' | 'performance' | 'custom';
  commissionRate: number;
  status: 'active' | 'suspended';
  totalOrders: number;
  totalCommission: number;
  lockedCommission: number;
  paidCommission: number;
  averageOrderValue: number;
  rank?: number;
  createdAt: string;
}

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

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'AGENT';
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
