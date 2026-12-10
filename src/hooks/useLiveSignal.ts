import { useStompFeed } from './useStompFeed';

const parse = (body: string) => JSON.parse(body);

/** Calls `onChange` for every message on a topic, for pages that just fetch again. */
export function useLiveSignal<T = unknown>(topic: string, onChange: (event: T) => void) {
  return useStompFeed<T>(topic, parse, onChange);
}
