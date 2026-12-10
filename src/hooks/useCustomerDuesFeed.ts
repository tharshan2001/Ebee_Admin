import { useStompFeed } from './useStompFeed';

const STOMP_TOPIC = '/topic/customer-dues';

interface CustomerDuesChangedMessage {
  customerId: string;
  customerName: string;
  newOutstanding: number;
  newAdvance: number;
  changeType: string;
}

export type DuesChangeType =
  | 'ORDER_CREATED'
  | 'PAYMENT_OUTSTANDING'
  | 'PAYMENT_ADVANCE'
  | 'CANCEL_UNPAID'
  | 'CANCEL_REFUND'
  | 'CANCEL_ADVANCE'
  | 'RETURN_REFUND'
  | 'RETURN_ADVANCE'
  | 'ADVANCE_CREDITED'
  | 'ADVANCE_USED'
  | 'MANUAL_ADJUSTMENT';

export interface CustomerDuesChangedEvent {
  customerId: string;
  customerName: string;
  outstandingBalance: number;
  advanceBalance: number;
  changeType: DuesChangeType;
}

function parseDuesEvent(body: string): CustomerDuesChangedEvent {
  const msg: CustomerDuesChangedMessage = JSON.parse(body);
  return {
    customerId: msg.customerId,
    customerName: msg.customerName,
    outstandingBalance: msg.newOutstanding,
    advanceBalance: msg.newAdvance,
    changeType: msg.changeType as DuesChangeType,
  };
}

export function useCustomerDuesFeed(onUpdate: (event: CustomerDuesChangedEvent) => void) {
  return useStompFeed(STOMP_TOPIC, parseDuesEvent, onUpdate);
}
