import api from './api';
import { toPageResponse, type PageResponse } from '../lib/pageResponse';

export type PurchaseOrderStatus = 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'RETURNED' | 'CANCELLED';

export type PurchasePaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CREDIT' | 'CARD_PAYMENT';

export type PurchasePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export interface PurchaseOrderAttachmentResponse {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number | null;
  contentType: string;
  uploadedById: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface PurchaseOrderItemResponse {
  id: string;
  productId: string;
  productName: string;
  productItemCode: string;
  quantity: number;
  receivedQuantity: number | null;
  returnedQuantity: number | null;
  unitPrice: number;
  sellingPrice: number | null;
  subtotal: number;
}

export interface PurchaseOrderResponse {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status: PurchaseOrderStatus;
  paymentMethod: PurchasePaymentMethod | null;
  paymentStatus: PurchasePaymentStatus | null;
  paidAmount: number | null;
  /** Value sent back to the supplier. totalAmount is the order as placed. */
  returnedAmount: number | null;
  outstandingBalance: number | null;
  paidAt: string | null;
  notes: string | null;
  receivedAt: string | null;
  totalAmount: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  items: PurchaseOrderItemResponse[];
  attachments: PurchaseOrderAttachmentResponse[];
}

export interface ReceiveOrderItem {
  itemId: string;
  receivedQuantity: number;
  /** Batch details (optional; expiryDate is required for products that track expiry). ISO dates. */
  lotNumber?: string;
  expiryDate?: string;
  manufacturedDate?: string;
  /** The product's new cost price, once approved. Left out, a product keeps the one it has. */
  newCostPrice?: number;
}

export interface ReceiveOrderRequest {
  items: ReceiveOrderItem[];
}

export interface ReturnItemsRequest {
  items: { itemId: string; returnQuantity: number }[];
  reason?: string;
}

export interface RecordRefundRequest {
  amount: number;
  paymentMethod: PurchasePaymentMethod;
  /** Bank/cash account the money went into; omit = default account for the method. */
  accountId?: string;
}

export interface RecordPaymentRequest {
  amount: number;
  paymentMethod: PurchasePaymentMethod;
  /** Bank/cash account the money was paid from; omit = default account for the method. */
  accountId?: string;
}

export interface CreatePurchaseOrderRequest {
  supplierId: string;
  notes?: string;
  paymentMethod?: PurchasePaymentMethod;
  paidAmount?: number;
  /** On a CREDIT order, how paidAmount was paid. */
  paidMethod?: PurchasePaymentMethod;
  items: {
    productId: string; quantity: number; unitPrice: number; sellingPrice?: number
    /** Already arrived: received as the order is created (create only). */
    receiveNow?: number; lotNumber?: string; expiryDate?: string; manufacturedDate?: string
    /** Approved cost price for what is received now. Left out, a product keeps the one it has. */
    newCostPrice?: number
  }[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

class PurchaseOrderService {
  async getAllPurchaseOrders(params?: { page?: number; size?: number; search?: string; status?: string }): Promise<PageResponse<PurchaseOrderResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.search) queryParams.set('search', params.search);
    if (params?.status) queryParams.set('status', params.status);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<PurchaseOrderResponse> | PurchaseOrderResponse[]>>(`/purchase-orders${query ? '?' + query : ''}`);
    return toPageResponse(data.data);
  }

  async getPurchaseOrderById(id: string): Promise<PurchaseOrderResponse> {
    const { data } = await api.get<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}`);
    return data.data!;
  }

  async createPurchaseOrder(request: CreatePurchaseOrderRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>('/purchase-orders', request);
    return data.data!;
  }

  async transitionStatus(id: string, newStatus: PurchaseOrderStatus): Promise<PurchaseOrderResponse> {
    const { data } = await api.patch<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/status`, { status: newStatus });
    return data.data!;
  }

  async updatePurchaseOrder(id: string, request: CreatePurchaseOrderRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.put<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}`, request);
    return data.data!;
  }

  async uploadAttachment(id: string, file: File): Promise<PurchaseOrderAttachmentResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post<ApiResponse<PurchaseOrderAttachmentResponse>>(`/purchase-orders/${id}/attachments`, formData);
    return data.data!;
  }

  async deleteAttachment(id: string, attachmentId: string): Promise<void> {
    await api.delete<ApiResponse<void>>(`/purchase-orders/${id}/attachments/${attachmentId}`);
  }

  async receiveOrder(id: string, request: ReceiveOrderRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/receive`, request);
    return data.data!;
  }

  /** PARTIALLY_RECEIVED → RECEIVED: the PO total becomes what actually arrived. */
  async closeShort(id: string, reason?: string): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/close-short`, null,
      { params: reason ? { reason } : {} });
    return data.data!;
  }

  async returnItems(id: string, request: ReturnItemsRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/return-items`, request);
    return data.data!;
  }

  async recordPayment(id: string, request: RecordPaymentRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/payments`, request);
    return data.data!;
  }

  async recordRefund(id: string, request: RecordRefundRequest): Promise<PurchaseOrderResponse> {
    const { data } = await api.post<ApiResponse<PurchaseOrderResponse>>(`/purchase-orders/${id}/refunds`, request);
    return data.data!;
  }
}

export const purchaseOrderService = new PurchaseOrderService();
export default purchaseOrderService;
