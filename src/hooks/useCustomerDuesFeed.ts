import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = import.meta.env.VITE_WS_URL;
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

function getAuthToken(): string | null {
  return (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string | null;
}

export function useCustomerDuesFeed(onUpdate: (event: CustomerDuesChangedEvent) => void) {
  const [connected, setConnected] = useState(false);
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  });

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      onConnect: () => {
        setConnected(true);
        client.subscribe(STOMP_TOPIC, (message) => {
          try {
            const msg: CustomerDuesChangedMessage = JSON.parse(message.body);
            const event: CustomerDuesChangedEvent = {
              customerId: msg.customerId,
              customerName: msg.customerName,
              outstandingBalance: msg.newOutstanding,
              advanceBalance: msg.newAdvance,
              changeType: msg.changeType as DuesChangeType,
            };
            onUpdateRef.current(event);
          } catch {
            // silent
          }
        });
      },
      onDisconnect: () => setConnected(false),
      onStompError: () => setConnected(false),
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  return { connected };
}
