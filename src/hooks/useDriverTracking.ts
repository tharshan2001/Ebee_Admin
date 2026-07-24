import { useState, useEffect, useRef, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import type { DriverLocation } from '../types';
import { trackingService } from '../services/trackingService';

const WS_URL = `${window.location.origin}/ws`;
const STOMP_TOPIC = '/topic/driver-locations';

function getAuthToken(): string | null {
  return (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string | null;
}

export function useDriverTracking() {
  const [locations, setLocations] = useState<DriverLocation[]>([]);
  const [connected, setConnected] = useState(false);
  const clientRef = useRef<Client | null>(null);

  const fetchInitial = useCallback(async () => {
    try {
      const data = await trackingService.getActiveLocations();
      if (data.length > 0) {
        setLocations(data);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchInitial();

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
            const loc: DriverLocation = JSON.parse(message.body);
            setLocations((prev) => {
              const existing = prev.findIndex((l) => l.driverId === loc.driverId);
              if (existing >= 0) {
                const next = [...prev];
                next[existing] = loc;
                return next;
              }
              return [...prev, loc];
            });
          } catch {
            // silent
          }
        });
      },
      onDisconnect: () => {
        setConnected(false);
      },
      onStompError: () => {
        setConnected(false);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
    };
  }, [fetchInitial]);

  return { locations, connected };
}
