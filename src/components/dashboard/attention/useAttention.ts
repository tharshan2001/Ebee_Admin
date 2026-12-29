import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { onConnectionChange } from '@/lib/websocket/stompClient'
import { deliveryService } from '@/services/deliveryService'
import { orderService } from '@/services/orderService'
import { reportService } from '@/services/reportService'
import { KINDS, type Kind, type Problem } from './deck'

/** Up to this many of a kind, the oldest ones. The totals count all of them. */
const SIZE = 200
/** One reload for a burst of changes. */
const SETTLE_MS = 500

interface Group { problems: Problem[]; total: number }

const LOADERS: Record<Kind, () => Promise<Group>> = {
  failed: async () => {
    const page = await deliveryService.getDeliveries({ status: 'FAILED', size: SIZE, sort: 'createdAt,asc' })
    return {
      total: page.totalElements,
      problems: page.content.map(delivery => ({ kind: 'failed', id: `failed-${delivery.orderId}`, since: delivery.failedAt ?? delivery.createdAt, delivery })),
    }
  },
  orders: async () => {
    const page = await orderService.getAllOrdersPaginated({ status: 'PENDING', page: 0, size: SIZE, sort: 'createdAt,asc' })
    return { total: page.totalElements, problems: page.content.map(order => ({ kind: 'orders', id: `orders-${order.id}`, since: order.createdAt, order })) }
  },
  // The same list the trip planner offers, so "Put on a trip" always finds the order there.
  driver: async () => {
    const waiting = (await orderService.getAllUnassignedOrders()).filter(order => order.deliveryStatus !== 'FAILED')
    return { total: waiting.length, problems: waiting.map(order => ({ kind: 'driver', id: `driver-${order.id}`, since: order.createdAt, order })) }
  },
  stock: async () => {
    const items = await reportService.getLowStockItems()
    return {
      total: items.length,
      problems: items.map(item => ({ kind: 'stock', id: `stock-${item.inventoryId ?? item.productId}`, since: item.lowSince ?? null, item })),
    }
  },
}

const age = (p: Problem) => p.since ? new Date(p.since).getTime() : Infinity

/** Everything waiting for the office right now, whatever period the dashboard shows. */
export function useAttention() {
  const [groups, setGroups] = useState<Partial<Record<Kind, Group>>>({})
  const [loading, setLoading] = useState(true)
  // Goes up with every load, so a slow one never replaces something newer.
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const mine = ++latest.current
    const results = await Promise.allSettled(KINDS.map(kind => LOADERS[kind]()))
    if (mine !== latest.current) return
    // A group that fails to refresh keeps what it had.
    setGroups(had => {
      const next = { ...had }
      results.forEach((r, i) => { if (r.status === 'fulfilled') next[KINDS[i]] = r.value })
      return next
    })
    setLoading(false)
  }, [])

  const wait = useRef<number | undefined>(undefined)
  const soon = useCallback(() => {
    wait.current ??= window.setTimeout(() => { wait.current = undefined; void reload() }, SETTLE_MS)
  }, [reload])

  useEffect(() => {
    const newest = latest
    void reload()
    return () => {
      newest.current++
      window.clearTimeout(wait.current)
      wait.current = undefined
    }
  }, [reload])

  useLiveSignal('/topic/order-changes', soon)
  useLiveSignal('/topic/deliveries', soon)

  // Changes made while the connection was down are never sent again, so load when it comes up.
  useEffect(() => {
    let watching = false
    const unwatch = onConnectionChange(connected => { if (watching && connected) soon() })
    watching = true
    return unwatch
  }, [soon])

  const problems = useMemo(() => KINDS.flatMap(kind => groups[kind]?.problems ?? [])
    .sort((a, b) => age(a) === age(b) ? 0 : age(a) - age(b)), [groups])
  return { problems, groups, loading, reload }
}
