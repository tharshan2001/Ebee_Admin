import { useEffect, useRef, useState } from 'react';
import { subscribe, connect } from '@/lib/websocket/stompClient';

export function useStompFeed<T>(topic: string, parse: (body: string) => T, onMessage: (event: T) => void) {
  const [connected, setConnected] = useState(false);
  const onMessageRef = useRef(onMessage);
  const parseRef = useRef(parse);

  useEffect(() => {
    onMessageRef.current = onMessage;
  });

  useEffect(() => {
    parseRef.current = parse;
  });

  useEffect(() => {
    let cancelled = false;

    connect().then(() => {
      if (cancelled) return;
      setConnected(true);
    }).catch((err) => {
      console.error(`[useStompFeed] Connect failed for ${topic}:`, err);
    });

    const unsubscribe = subscribe(topic, (message) => {
      try {
        const event = parseRef.current(message.body);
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
  }, [topic]);

  return { connected };
}
