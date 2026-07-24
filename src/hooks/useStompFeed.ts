import { useEffect, useRef, useState } from 'react';
import { subscribe, connect } from '@/lib/stompClient';

export function useStompFeed<T>(topic: string, parse: (body: string) => T, onMessage: (event: T) => void) {
  const [connected, setConnected] = useState(false);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  });

  useEffect(() => {
    let cancelled = false;

    connect().then(() => {
      if (cancelled) return;
      setConnected(true);
    });

    const unsubscribe = subscribe(topic, (message) => {
      try {
        const event = parse(message.body);
        onMessageRef.current(event);
      } catch (e) {
        console.error(`[useStompFeed] Parse error on ${topic}:`, e);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      setConnected(false);
    };
  }, [topic, parse]);

  return { connected };
}
