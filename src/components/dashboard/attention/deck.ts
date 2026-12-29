import type { DeliveryResponse } from '@/services/deliveryService'
import type { OrderResponse } from '@/services/orderService'
import type { LowStockItem } from '@/services/reportService'

export const KINDS = ['failed', 'orders', 'driver', 'stock'] as const
export type Kind = typeof KINDS[number]

export type Problem = {
  id: string
  /** Since when it has been waiting. Null when that isn't known. */
  since: string | null
} & (
  | { kind: 'failed'; delivery: DeliveryResponse }
  | { kind: 'orders' | 'driver'; order: OrderResponse }
  | { kind: 'stock'; item: LowStockItem }
)

export interface Deck {
  /** Oldest first, all kinds together. */
  problems: Problem[]
  /** Which one is shown. */
  at: number
  /** Where it came in from: 1 the right, -1 the left. */
  way: 1 | -1
}

export const begin = (problems: Problem[]): Deck => ({ problems, at: 0, way: 1 })

/** News never replaces the card being read. When that problem is gone, the next one still open takes its place. */
export function follow(deck: Deck, problems: Problem[]): Deck {
  const index = new Map(problems.map((p, i) => [p.id, i]))
  const later = [...deck.problems.slice(deck.at), ...deck.problems.slice(0, deck.at)]
  const next = later.find(p => index.has(p.id))
  return { problems, at: next ? index.get(next.id)! : 0, way: 1 }
}

/** One on or one back, round and round. */
export function step(deck: Deck, way: 1 | -1): Deck {
  const n = deck.problems.length
  return n < 2 ? deck : { ...deck, at: (deck.at + way + n) % n, way }
}

/** Straight to one of them. */
export const pick = (deck: Deck, at: number): Deck => at === deck.at ? deck : { ...deck, at, way: at > deck.at ? 1 : -1 }

/** Which problems have an icon, three at most. Open: the one shown and its neighbours. Closed: the one shown, then the next ones round. */
export function marks({ problems, at }: Deck, open: boolean): number[] {
  const n = problems.length
  const size = Math.min(3, n)
  const first = open ? Math.max(0, Math.min(at - 1, n - size)) : at
  return Array.from({ length: size }, (_, i) => (first + i) % n)
}
