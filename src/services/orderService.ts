import api from './api';
import type { ExpenseResponse } from './expenseService';
import { extractContent, toPageResponse } from '../lib/pageResponse';

export interface OrderItemRequest {
  /** Required unless comboId is set. */
  productItemCode?: string;
  quantity: number;
  comboId?: string;
  applyFreeProductAsDiscount?: boolean;
  discountType?: 'PERCENTAGE' | 'FIXED';
  discountValue?: number;
  /** Sell by this pack (product unit id); quantity then counts packs. */
  unitId?: string;
}

export type PaymentMethod = 'CASH' | 'COD' | 'BANK_TRANSFER' | 'CREDIT' | 'CARD_PAYMENT' | 'CHEQUE' | 'DISCOUNT';
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED';

export interface RecordPaymentRequest {
  amount: number;
  paymentMethod: PaymentMethod;
  chequeNumber?: string;
  proofFileUrl?: string;
  /** Bank/cash account the money went into; omit = default account for the method. */
  accountId?: string;
}

export type RefundChoice = 'REFUND' | 'CREDIT_ADVANCE';

export interface ReturnItemRequest {
  orderItemId: string;
  quantity: number;
}

export interface ReturnOrderItemRequest {
  items: ReturnItemRequest[] | null;
  refundChoice: RefundChoice;
  notes?: string;
}

export interface OrderSettlementRequest {
  refundChoice: RefundChoice;
  notes?: string;
}

export interface PaymentResponse {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  chequeNumber: string | null;
  proofFileUrl: string | null;
  recordedByName: string | null;
  createdAt: string;
  /** The day the cheque came back; it no longer counts as paid. */
  bouncedOn: string | null;
}

/** What recording a cheque as bounced will do. */
export interface BounceChequePreview {
  chequeNumber: string;
  /** The whole cheque, also what it paid on other orders. */
  amount: number;
  accountName: string | null;
  receivedOn: string;
  otherOrders: string[];
}

export interface CreateOrderRequest {
  agentCode?: string;
  customerPhoneNumber: string;
  paymentMethod: PaymentMethod;
  paidAmount?: number;
  /** On a CREDIT order, how paidAmount was paid. */
  paidMethod?: PaymentMethod;
  chequeNumber?: string;
  proofFileUrl?: string;
  notes?: string;
  items: OrderItemRequest[];
  /** Bank/cash account the upfront payment went into; omit = default account for the method. */
  accountId?: string;
  /** Location the stock ships from; omit = agent's home location, else the default. */
  locationId?: string;
}

export interface OrderPreviewRequest {
  agentCode?: string;
  /** Without a known customer, normal (not price group) prices are used. */
  customerPhoneNumber?: string;
  locationId?: string;
  items: OrderItemRequest[];
}

/** What an unsaved order would cost, as the server will charge it. */
export interface OrderPreview {
  /** One per requested item, in request order. */
  lines: Array<{ unitPrice: number; listUnitPrice: number; subtotal: number }>;
  total: number;
  taxTotal: number;
  /** Quantities are in stock units. */
  shortages: Array<{ productName: string; requested: number; available: number }>;
}

export interface OrderItemResponse {
  id: string;
  /** Null, like the name and code, on a combo line. */
  productId: string | null;
  productName: string | null;
  productItemCode: string | null;
  quantity: number;
  unitPrice: number;
  originalUnitPrice: number | null;
  subtotal: number;
  discountType: 'PERCENTAGE' | 'FIXED' | null;
  discountValue: number | null;
  costPrice: number | null;
  comboId: string | null;
  comboName: string | null;
  isFreeProduct: boolean | null;
  returnedQuantity: number;
  returnableQuantity: number;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  agentId: string;
  agentCode: string;
  agentName: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  /** The part of paidAmount that is a bill discount, not money the customer paid. */
  billDiscount: number;
  /** Online orders only: part of totalAmount. */
  deliveryFee?: number | null;
  paidAt: string | null;
  outstandingBalance: number;
  notes: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  district: string | null;
  deliveryStatus: string | null;
  failedDeliveryAttempts?: number;
  deliveryAssignedToId: string | null;
  deliveryAssignedToName: string | null;
  deliveryScheduledDate: string | null;
  deliveryNotes: string | null;
  deliveryPhotoUrl: string | null;
  deliverySignatureUrl: string | null;
  driverNotes: string | null;
  deliveredAt: string | null;
  tripId: string | null;
  orderSource: 'AGENT' | 'DIRECT';
  items: OrderItemResponse[];
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED' | 'RETURN_EXCHANGE' | 'FAILED';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface OrderLocation {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  source: 'CUSTOMER' | 'DRIVER' | null;
  locatedAt: string | null;
  deliveredLatitude: number | null;
  deliveredLongitude: number | null;
  deliveredAccuracy: number | null;
  farFromPin: boolean;
}

const OPEN_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'FAILED'];

export const orderService = {
  previewOrder: async (data: OrderPreviewRequest): Promise<OrderPreview> => {
    const response = await api.post<ApiResponse<OrderPreview>>('/orders/preview', data);
    return response.data.data!;
  },

  createOrder: async (data: CreateOrderRequest): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>('/orders', data);
    return response.data.data!;
  },

  getOrderById: async (id: string): Promise<OrderResponse> => {
    const response = await api.get<ApiResponse<OrderResponse>>(`/orders/${id}`);
    return response.data.data!;
  },

  getOrderByNumber: async (orderNumber: string): Promise<OrderResponse> => {
    const response = await api.get<ApiResponse<OrderResponse>>(`/orders/number/${orderNumber}`);
    return response.data.data!;
  },

  getOrdersByAgentId: async (agentId: string): Promise<OrderResponse[]> => {
    const response = await api.get<ApiResponse<OrderResponse[]>>(`/orders/agent/${agentId}`);
    return response.data.data ?? [];
  },

  getOrdersByCustomerId: async (customerId: string, paymentStatus?: string): Promise<OrderResponse[]> => {
    const params = paymentStatus ? `?paymentStatus=${paymentStatus}` : '';
    const response = await api.get<ApiResponse<OrderResponse[]>>(`/orders/customer/${customerId}${params}`);
    return response.data.data ?? [];
  },

  getCustomerOrdersPaginated: async (customerId: string, params?: { page?: number; size?: number; sort?: string }): Promise<PageResponse<OrderResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<OrderResponse>>>(`/orders/customer/${customerId}/paginated${query ? '?' + query : ''}`);
    return toPageResponse(response.data.data);
  },

  getAllOrders: async (params?: { page?: number; size?: number; sort?: string; status?: string }): Promise<OrderResponse[]> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.status) queryParams.set('status', params.status);
    if (!params?.size) queryParams.set('size', '100');
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<OrderResponse> | OrderResponse[]>>(`/orders${query ? '?' + query : ''}`);
    return extractContent(response.data.data);
  },

  /** `search` covers order number, customer name and phone, and agent name; `from` is the first day (yyyy-mm-dd). */
  getAllOrdersPaginated: async (params?: { page?: number; size?: number; sort?: string; status?: string; search?: string; from?: string }): Promise<PageResponse<OrderResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.status) queryParams.set('status', params.status);
    if (params?.search) queryParams.set('search', params.search);
    if (params?.from) queryParams.set('from', params.from);
    const query = queryParams.toString();
    const response = await api.get<ApiResponse<PageResponse<OrderResponse> | OrderResponse[]>>(`/orders${query ? '?' + query : ''}`);
    return toPageResponse(response.data.data);
  },

  /** An agent's own orders. The server has no filters for these, so they are applied here. */
  getMyOrdersFiltered: async (params: { page: number; size: number; sort?: string; status?: string; search?: string; from?: string }) => {
    const response = await api.get<ApiResponse<OrderResponse[]>>('/orders/my');
    const all = response.data.data ?? [];
    const words = params.search?.toLowerCase();
    const found = all
      .filter(o => (!params.status || o.status === params.status)
        && (!params.from || (o.createdAt ?? '') >= params.from)
        && (!words || [o.orderNumber, o.customerName, o.customerPhone].some(v => v?.toLowerCase().includes(words))))
      .sort((a, b) => (params.sort?.endsWith('asc') ? 1 : -1) * (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
    return {
      content: found.slice(params.page * params.size, (params.page + 1) * params.size),
      totalElements: found.length,
      totalPages: Math.max(1, Math.ceil(found.length / params.size)),
    };
  },

  /** Every order still being worked on, failed deliveries included. The server lists one status at a time. */
  getOpenOrders: async (): Promise<OrderResponse[]> => {
    const lists = await Promise.all(OPEN_STATUSES.map(async status => {
      const all: OrderResponse[] = [];
      for (let page = 0; ; page++) {
        const res = await orderService.getAllOrdersPaginated({ page, size: 200, sort: 'createdAt,asc', status });
        all.push(...res.content);
        if (res.content.length === 0 || page + 1 >= res.totalPages) return all;
      }
    }));
    return lists.flat();
  },

  /** The same for an agent's own orders, with how many were delivered. */
  getMyOpenOrders: async () => {
    const response = await api.get<ApiResponse<OrderResponse[]>>('/orders/my');
    const all = response.data.data ?? [];
    return { open: all.filter(o => OPEN_STATUSES.includes(o.status)), delivered: all.filter(o => o.status === 'DELIVERED').length };
  },

  getUnassignedOrders: async (params?: { page?: number; size?: number; sort?: string }): Promise<PageResponse<OrderResponse>> => {
    const searchParams = new URLSearchParams();
    if (params?.page !== undefined) searchParams.set('page', String(params.page));
    if (params?.size !== undefined) searchParams.set('size', String(params.size));
    if (params?.sort) searchParams.set('sort', params.sort);
    if (!searchParams.has('sort')) searchParams.set('sort', 'createdAt,desc');
    if (!searchParams.has('size')) searchParams.set('size', '20');
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    const response = await api.get<ApiResponse<PageResponse<OrderResponse>>>(`/orders/unassigned${query}`);
    return toPageResponse(response.data.data);
  },

  /** Every order waiting for a trip, so search and filters cover them all. Pages at the backend's maximum. */
  getAllUnassignedOrders: async (): Promise<OrderResponse[]> => {
    const all: OrderResponse[] = [];
    for (let page = 0; ; page++) {
      const res = await orderService.getUnassignedOrders({ page, size: 200 });
      all.push(...res.content);
      if (res.last || res.content.length === 0 || page + 1 >= res.totalPages) return all;
    }
  },

  updateOrderStatus: async (id: string, status: OrderStatus): Promise<OrderResponse> => {
    const response = await api.patch<ApiResponse<OrderResponse>>(`/orders/${id}/status?status=${status}`);
    return response.data.data!;
  },

  recordPayment: async (id: string, data: RecordPaymentRequest): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/payment`, data);
    return response.data.data!;
  },

  /** The office only: a flat discount on the bill, booked as an expense. */
  giveDiscount: async (id: string, data: { amount: number; reason: string }): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/discount`, data);
    return response.data.data!;
  },

  /** The order's discounts that still count, with their reasons (admin only). */
  getDiscounts: async (id: string): Promise<ExpenseResponse[]> => {
    const response = await api.get<ApiResponse<ExpenseResponse[]>>(`/orders/${id}/discounts`);
    return response.data.data ?? [];
  },

  /** Takes a discount back: the customer owes it again (admin only). */
  undoDiscount: async (id: string, discountId: string, reason: string): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/discounts/${discountId}/undo`, { reason });
    return response.data.data!;
  },

  getLocation: async (id: string): Promise<OrderLocation> => {
    const response = await api.get<ApiResponse<OrderLocation>>(`/orders/${id}/location`);
    return response.data.data as OrderLocation;
  },

  getPaymentHistory: async (id: string): Promise<PaymentResponse[]> => {
    const response = await api.get<ApiResponse<PaymentResponse[]>>(`/orders/${id}/payments`);
    return response.data.data ?? [];
  },

  previewBounce: async (id: string, paymentId: string): Promise<BounceChequePreview> => {
    const response = await api.get<ApiResponse<BounceChequePreview>>(`/orders/${id}/payments/${paymentId}/bounce`);
    return response.data.data!;
  },

  /** The bank sent the cheque back: the customer owes it again (admin only). */
  bounceCheque: async (id: string, paymentId: string, request: { date: string; bankCharge?: number }): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/payments/${paymentId}/bounce`, request);
    return response.data.data!;
  },

  /** The backend always requires refundChoice; it only matters when the customer has paid something. */
  cancelOrder: async (id: string, refundChoice: RefundChoice): Promise<OrderResponse> => {
    const response = await api.patch<ApiResponse<OrderResponse>>(`/orders/${id}/cancel`, { refundChoice });
    return response.data.data!;
  },

  returnOrder: async (id: string, request: ReturnOrderItemRequest): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/return`, request);
    return response.data.data!;
  },

  useAdvance: async (id: string, amount: number): Promise<OrderResponse> => {
    const response = await api.post<ApiResponse<OrderResponse>>(`/orders/${id}/use-advance`, { amount });
    return response.data.data!;
  },

  downloadInvoice: async (id: string): Promise<Blob> => {
    const response = await api.get(`/orders/${id}/invoice`, {
      responseType: 'blob',
    });
    return response.data;
  },

  downloadReceipt: async (id: string): Promise<Blob> => {
    const response = await api.get(`/orders/${id}/receipt`, {
      responseType: 'blob',
    });
    return response.data;
  },

  downloadShippingLabel: async (id: string): Promise<Blob> => {
    const response = await api.get(`/orders/${id}/shipping-label`, {
      responseType: 'blob',
    });
    return response.data;
  },

  uploadPaymentProof: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post<ApiResponse<{ url: string }>>('/uploads/payment-proof', formData);
    return response.data.data!.url;
  },

  initiateReturnExchange: async (orderId: string, items: ReturnItemRequest[], reason: string): Promise<ReturnExchangeResponse> => {
    const response = await api.post<ApiResponse<ReturnExchangeResponse>>(`/orders/${orderId}/return-exchange`, {
      items,
      reason,
    });
    return response.data.data!;
  },

  getReturnExchangeByOrder: async (orderId: string): Promise<ReturnExchangeResponse> => {
    const response = await api.get<ApiResponse<ReturnExchangeResponse>>(`/orders/${orderId}/return-exchange`);
    return response.data.data!;
  },

  reviewReturnExchange: async (returnExchangeId: string, approvedAmount: number, resolutionType: ReturnExchangeResolution, notes?: string): Promise<ReturnExchangeResponse> => {
    const response = await api.post<ApiResponse<ReturnExchangeResponse>>(`/orders/${returnExchangeId}/return-exchange/review`, {
      approvedAmount,
      resolutionType,
      notes,
    });
    return response.data.data!;
  },

  getPendingReturnExchanges: async (): Promise<ReturnExchangeResponse[]> => {
    const response = await api.get<ApiResponse<ReturnExchangeResponse[]>>('/orders/return-exchange/pending');
    return response.data.data ?? [];
  },

  getReturnExchangePendingCount: async (): Promise<number> => {
    const response = await api.get<ApiResponse<number>>('/orders/return-exchange/count');
    return response.data.data ?? 0;
  },
};

export interface ReturnRequestItemResponse {
  id: string;
  orderItemId: string;
  productName: string;
  productItemCode: string | null;
  quantity: number;
  unitRefundAmount: number;
  subtotal: number;
}

export interface ReturnExchangeResponse {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  requestedAmount: number;
  approvedAmount: number | null;
  status: ReturnExchangeStatus;
  resolutionType: ReturnExchangeResolution | null;
  reason: string;
  notes: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  items: ReturnRequestItemResponse[];
}

export type ReturnExchangeStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type ReturnExchangeResolution = 'ADVANCE' | 'CASH' | 'BANK_TRANSFER' | 'REJECTED';

export default orderService;
