import type { DeliveryResponse } from '@/services/deliveryService'
import type { OrderResponse } from '@/services/orderService'
import type { LowStockItem } from '@/services/reportService'

/** Most urgent first: the deck is stacked in this order. */
export const KINDS = ['failed', 'orders', 'stock'] as const
export type Kind = typeof KINDS[number]

export type Problem =
  | { kind: 'failed'; id: string; delivery: DeliveryResponse }
  | { kind: 'orders'; id: string; order: OrderResponse }
  | { kind: 'stock'; id: string; item: LowStockItem }

export interface Deck {
  problems: Problem[]
  /** Which one is on top. */
  at: number
  /** The card that just left the top: 1 when it was fixed, -1 when it was skipped. */
  left: { id: string; way: -1 | 1 } | null
  /** The new top card comes back from the left. */
  back: boolean
}

export const begin = (problems: Problem[]): Deck => ({ problems, at: 0, left: null, back: false })

/** New problems never replace the card being read. When that one is gone, the next one still open takes its place. */
export function follow(deck: Deck, problems: Problem[]): Deck {
  const top = deck.problems[deck.at]
  if (!top) return begin(problems)
  const index = new Map(problems.map((p, i) => [p.id, i]))
  const same = index.get(top.id)
  if (same !== undefined) return { problems, at: same, left: null, back: false }
  const next = deck.problems.slice(deck.at + 1).find(p => index.has(p.id))
  return {
    problems,
    at: next ? index.get(next.id)! : Math.max(0, problems.length - 1),
    left: { id: top.id, way: 1 },
    back: false,
  }
}

export function goTo(deck: Deck, at: number): Deck {
  if (at === deck.at || !deck.problems[at]) return deck
  return { ...deck, at, left: at > deck.at ? { id: deck.problems[deck.at].id, way: -1 } : null, back: at < deck.at }
}
