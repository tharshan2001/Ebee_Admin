import { useStompFeed } from './useStompFeed';

export interface OrderStatusChangedEvent {
  orderId: string;
  orderNumber: string;
  previousStatus: string | null;
  newStatus: string;
  agentName: string | null;
  customerName: string | null;
  customerPhone: string | null;
  total: number;
  paidAmount: number;
  occurredAt: string;
  created: boolean;
}

const parseOrderEvent = (body: string): OrderStatusChangedEvent => JSON.parse(body);

export function useOrderFeed(onUpdate: (event: OrderStatusChangedEvent) => void) {
  return useStompFeed('/topic/orders', parseOrderEvent, onUpdate);
}
