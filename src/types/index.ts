export interface Payout {
  id: string;
  agentId: string;
  agentName: string;
  totalAmount: number;
  commissionIds: string[];
  paidAt?: string | null;
  pdfUrl?: string | null;
  status: 'PENDING' | 'PROCESSED';
  createdAt: string;
  updatedAt: string;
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

export interface UserProfileResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  createdAt: string;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  createdAt: string;
}

export interface AgentApplicationResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  createdAt: string;
}

export interface AgentApplicationRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface Product {
  id: string;
  name: string;
  itemCode: string;
  price: number;
  category: string;
  description: string | null;
  isActive: boolean;
  imageUrls: string[];
  inventory: {
    id: string;
    productId: string;
    quantity: number;
    reservedQuantity: number;
    availableQuantity: number;
    reorderLevel: number | null;
    averageCost: number;
    isLowStock: boolean;
    warehouseLocation?: string;
  } | null;
}

export interface ProductRequest {
  name: string;
  itemCode: string;
  category?: string;
  price?: number;
  costPrice?: number;
  description?: string;
}

export interface DriverLocationPoint {
  latitude: number;
  longitude: number;
  bearing: number | null;
  speed: number | null;
  accuracy: number | null;
  timestamp: string;
  seq: number;
}

export interface DriverLocation {
  driverId: string;
  driverName: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  bearing: number | null;
  speed: number | null;
  recordedAt: string;
  photoUrl?: string;
  points?: DriverLocationPoint[];
  baseSeq?: number;
}

export interface DriverLocationUpdate {
  driverId: string;
  driverName: string;
  photoUrl?: string;
  latitude: number;
  longitude: number;
  bearing: number | null;
  speed: number | null;
  accuracy: number | null;
  recordedAt: string;
  seq: number;
  ageSeconds?: number;
}

export interface TripOrderMarker {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  street: string;
  addressLine2: string | null;
  city: string;
  postalCode: string | null;
  district: string;
  country: string;
  deliveryStatus: string | null;
  orderStatus: string;
  totalAmount: number;
  formattedAddress: string;
  deliveredAt: string | null;
  outstandingBalance: number | null;
  /** Where it was handed over, or the spot saved for it. Null when neither is known. */
  latitude: number | null;
  longitude: number | null;
  status: string | null;
}
