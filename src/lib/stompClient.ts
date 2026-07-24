import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = `${window.location.origin}/ws`;

type MessageCallback = (message: IMessage) => void;

interface TopicSubscription {
  topic: string;
  callback: MessageCallback;
  subscription: StompSubscription | null;
}

let client: Client | null = null;
let subscriptions: TopicSubscription[] = [];
let connectionPromise: Promise<void> | null = null;

function getToken(): string | null {
  return (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string | null;
}

function getClient(): Client {
  if (client) return client;

  client = new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    reconnectDelay: 5000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    connectHeaders: {
      get Authorization() {
        return `Bearer ${getToken()}`;
      },
    },
    onConnect: () => {
      console.log('[stomp] Connected');
      for (const sub of subscriptions) {
        if (!sub.subscription && sub.topic) {
          sub.subscription = client!.subscribe(sub.topic, sub.callback);
        }
      }
    },
    onDisconnect: () => {
      console.log('[stomp] Disconnected');
      for (const sub of subscriptions) {
        sub.subscription = null;
      }
    },
    onStompError: (frame) => {
      console.error('[stomp] Error:', frame.headers['message']);
    },
  });

  return client;
}

export function connect(): Promise<void> {
  if (client?.active) return Promise.resolve();
  if (connectionPromise) return connectionPromise;

  connectionPromise = new Promise<void>((resolve) => {
    const c = getClient();
    const originalOnConnect = c.onConnect;
    c.onConnect = (frame) => {
      originalOnConnect?.(frame);
      resolve();
    };
    c.activate();
  });

  return connectionPromise;
}

export function subscribe(topic: string, callback: MessageCallback): () => void {
  const entry: TopicSubscription = { topic, callback, subscription: null };
  subscriptions.push(entry);

  if (client?.active) {
    entry.subscription = client.subscribe(topic, callback);
  }

  return () => {
    entry.subscription?.unsubscribe();
    subscriptions = subscriptions.filter(s => s !== entry);

    if (subscriptions.length === 0 && client?.active) {
      client.deactivate();
      client = null;
      connectionPromise = null;
    }
  };
}
