import { useStompFeed } from './useStompFeed';

export interface DeliveryStatusChangedEvent {
  orderId: string;
  orderNumber: string;
  previousStatus: string;
  newStatus: string;
  driverId: string | null;
  driverName: string | null;
  customerName: string | null;
  district: string | null;
  reason: string | null;
  occurredAt: string;
}

const parseDeliveryEvent = (body: string): DeliveryStatusChangedEvent => JSON.parse(body);

export function useDeliveryFeed(onUpdate: (event: DeliveryStatusChangedEvent) => void) {
  return useStompFeed('/topic/deliveries', parseDeliveryEvent, onUpdate);
}
