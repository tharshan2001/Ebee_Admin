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

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
}

export type OrderStatus = 'processing' | 'out_for_delivery' | 'delivered' | 'returned' | 'failed';

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  agentCodeUsed: string;
  agentName: string;
  totalValue: number;
  commissionAmount: number;
  status: OrderStatus;
  createdAt: string;
  deliveredAt?: string;
  commissionStatus: 'pending' | 'locked' | 'payable' | 'paid' | 'reversed';
  lockedUntil?: string;
  serialNumber?: string;
  driverId?: string;
  driverName?: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  driverId: string;
  driverName: string;
  status: 'assigned' | 'en_route' | 'arrived' | 'delivered' | 'failed';
  deliveredAt?: string;
  photoUrl?: string;
  signatureUrl?: string;
  serialScanned?: string;
  failureReason?: string;
  createdAt: string;
}

export interface Commission {
  id: string;
  agentId: string;
  agentName: string;
  orderId: string;
  amount: number;
  status: 'pending' | 'locked' | 'payable' | 'paid' | 'reversed';
  lockedUntil?: string;
  createdAt: string;
  paidAt?: string;
}

export interface Driver {
  id: string;
  name: string;
  vehicleType: string;
  phone: string;
  currentLat?: number;
  currentLng?: number;
  status: 'off_duty' | 'on_duty' | 'on_delivery';
  currentAssignment?: string;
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
