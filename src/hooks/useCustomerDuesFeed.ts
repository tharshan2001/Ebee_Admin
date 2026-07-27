import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = `${window.location.origin}/ws`;
const STOMP_TOPIC = '/topic/customer-dues';

export interface CustomerDuesChangedEvent {
  customerId: string;
  customerName: string;
  outstandingBalance: number;
  advanceBalance: number;
  changeType: 'OUTSTANDING_CHANGED' | 'ADVANCE_CHANGED';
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
            const event: CustomerDuesChangedEvent = JSON.parse(message.body);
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
