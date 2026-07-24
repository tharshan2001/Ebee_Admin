import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = `${window.location.origin}/ws`;
const STOMP_TOPIC = '/topic/orders';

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

function getAuthToken(): string | null {
  return (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string | null;
}

export function useOrderFeed(onUpdate: (event: OrderStatusChangedEvent) => void) {
  const [connected, setConnected] = useState(false);
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  });

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      console.warn('[useOrderFeed] No auth token, skipping');
      return;
    }

    console.log('[useOrderFeed] Connecting to', WS_URL);
    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      onConnect: () => {
        console.log('[useOrderFeed] Connected, subscribing to', STOMP_TOPIC);
        setConnected(true);
        client.subscribe(STOMP_TOPIC, (message) => {
          try {
            const event: OrderStatusChangedEvent = JSON.parse(message.body);
            console.log('[useOrderFeed] Received:', event);
            onUpdateRef.current(event);
          } catch (e) {
            console.error('[useOrderFeed] Parse error:', e);
          }
        });
      },
      onDisconnect: () => { console.log('[useOrderFeed] Disconnected'); setConnected(false); },
      onStompError: (frame) => { console.error('[useOrderFeed] STOMP error:', frame.headers['message']); setConnected(false); },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  return { connected };
}
