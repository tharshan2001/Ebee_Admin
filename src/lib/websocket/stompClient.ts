import { useAuthStore } from '@/stores/authStore';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = import.meta.env.VITE_WS_URL;

type MessageCallback = (message: IMessage) => void;

interface TopicSubscription {
  topic: string;
  callback: MessageCallback;
  subscription: StompSubscription | null;
}

let client: Client | null = null;
let subscriptions: TopicSubscription[] = [];
let connectResolvers: Array<() => void> = [];
let connectRejecters: Array<(err: Error) => void> = [];
const connectionListeners = new Set<(connected: boolean) => void>();

/** Calls back with the current state, then every time the connection comes or goes. */
export function onConnectionChange(listener: (connected: boolean) => void): () => void {
  connectionListeners.add(listener);
  listener(!!client?.connected);
  return () => { connectionListeners.delete(listener); };
}

function getToken(): string | null {
  return (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string | null;
}

function ensureClient(): Client {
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
          console.log('[stomp] Subscribing to:', sub.topic);
          sub.subscription = client!.subscribe(sub.topic, (msg) => {
            console.log('[stomp] Message on', sub.topic, ':', msg.body?.substring(0, 100));
            sub.callback(msg);
          });
        }
      }
      const resolvers = connectResolvers;
      connectResolvers = [];
      connectRejecters = [];
      resolvers.forEach((r) => r());
      connectionListeners.forEach((listener) => listener(true));
    },
    onDisconnect: () => {
      console.log('[stomp] Disconnected');
      for (const sub of subscriptions) {
        sub.subscription = null;
      }
    },
    onStompError: (frame) => {
      console.error('[stomp] STOMP Error:', frame.headers['message'], frame.body);
    },
    onWebSocketClose: (evt) => {
      console.log('[stomp] WebSocket closed:', evt?.code, evt?.reason, '- scheduling reconnect');
      connectionListeners.forEach((listener) => listener(false));
      // Subscriptions die with the socket; forget them so they are made again on reconnect.
      for (const sub of subscriptions) {
        sub.subscription = null;
      }
      const c = client;
      if (c) {
        setTimeout(() => {
          if (client && !client.connected && !client.active) {
            console.log('[stomp] Reconnecting after WebSocket close');
            client.activate();
          } else if (client && client.active) {
            console.log('[stomp] Client already reconnecting or connected');
          }
        }, 1000);
      }
    },
    onWebSocketError: (evt) => {
      console.error('[stomp] WebSocket error:', evt);
    },
  });

  return client;
}

export function connect(): Promise<void> {
  const c = ensureClient();

  if (c.connected) return Promise.resolve();

  if (c.active) {
    return new Promise<void>((resolve) => connectResolvers.push(resolve));
  }

  return new Promise<void>((resolve, reject) => {
    connectResolvers.push(resolve);
    connectRejecters.push(reject);
    c.activate();
  });
}

// Mirrors the server's TopicAuthorizationRegistry. A refused subscription closes the whole
// connection, taking every other feed with it, so it must not be asked for.
function allowed(topic: string): boolean {
  if (!topic.startsWith('/topic/')) return true;
  const role = useAuthStore.getState().user?.role;
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return true;
  if (topic === '/topic/deliveries') return role === 'AGENT' || role === 'DRIVER';
  if (topic === '/topic/trips' || topic.startsWith('/topic/trip-orders/')) return role === 'DRIVER';
  return false;
}

export function subscribe(topic: string, callback: MessageCallback): () => void {
  if (!allowed(topic)) return () => {};
  const entry: TopicSubscription = { topic, callback, subscription: null };
  subscriptions.push(entry);

  const c = client;
  if (c?.connected) {
    entry.subscription = c.subscribe(topic, (msg) => {
      console.log('[stomp] Message on', topic, ':', msg.body?.substring(0, 100));
      callback(msg);
    });
  } else if (c && !c.active) {
    connect().then(() => {
      if (entry.subscription) return;
      if (!subscriptions.includes(entry)) return;
      entry.subscription = c.subscribe(topic, (msg) => {
        console.log('[stomp] Message on', topic, ':', msg.body?.substring(0, 100));
        callback(msg);
      });
    }).catch((err) => {
      console.error('[stomp] Subscribe error for', topic, ':', err);
    });
  }

  return () => {
    entry.subscription?.unsubscribe();
    subscriptions = subscriptions.filter(s => s !== entry);

    if (subscriptions.length === 0 && client) {
      client.deactivate();
      client = null;
      connectResolvers = [];
      connectRejecters = [];
    }
  };
}

export function send(destination: string, body?: string): void {
  const c = client;
  if (c?.connected) {
    c.publish({
      destination,
      headers: { 'content-type': 'application/json' },
      body,
    });
  }
}
