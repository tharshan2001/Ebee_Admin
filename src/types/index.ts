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
}
