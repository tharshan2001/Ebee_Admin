import { useCallback, useEffect, useRef, useState } from 'react'
import type { OrderStatusChangedEvent } from '@/hooks/useOrderFeed'
import { onConnectionChange } from '@/lib/websocket/stompClient'
import { orderService, type OrderStatus } from '@/services/orderService'
import { reportService } from '@/services/reportService'
import { toIslandOrder, withStatus, type OpenOrders } from './orders'

async function load(isAdmin: boolean): Promise<OpenOrders> {
  if (!isAdmin) {
    const [open, delivered] = await Promise.all([orderService.getOpenOrders(true), orderService.countMyDelivered()])
    return { orders: open.map(toIslandOrder), delivered }
  }
  const [open, summary] = await Promise.all([orderService.getOpenOrders(), reportService.getOrderSummary('all')])
  return { orders: open.map(toIslandOrder), delivered: summary.deliveredCount }
}

/** Every open order, kept up to date by the live feed. */
export function useOpenOrders(isAdmin: boolean) {
  const [open, setOpen] = useState<OpenOrders | null>(null)
  const [failed, setFailed] = useState(false)
  const orders = useRef<OpenOrders | null>(null)
  /** Counts the changes heard, so an answer that was already on its way can't undo one. */
  const heard = useRef(0)
  const run = useRef(0)
  const timer = useRef(0)

  const keep = useCallback((next: OpenOrders) => { orders.current = next; setOpen(next) }, [])

  const reload = useCallback(async () => {
    const id = ++run.current
    try {
      for (;;) {
        const before = heard.current
        const next = await load(isAdmin)
        if (id !== run.current) return
        if (before !== heard.current) continue
        keep(next)
        setFailed(false)
        return
      }
    } catch (error) {
      if (id !== run.current) return
      console.error('Failed to load the open orders:', error)
      setFailed(true)
    }
  }, [isAdmin, keep])

  useEffect(() => {
    void reload()
    const runs = run
    let lost = false
    // Messages missed while the connection was down are never sent again
    const forget = onConnectionChange(connected => {
      if (connected && lost) void reload()
      lost = !connected
    })
    return () => { runs.current++; clearTimeout(timer.current); forget() }
  }, [reload])

  const update = useCallback((id: string, status: OrderStatus) => {
    heard.current++
    if (orders.current) keep(withStatus(orders.current, id, status))
  }, [keep])

  const follow = useCallback((event: OrderStatusChangedEvent) => {
    if (orders.current?.orders.some(o => o.id === event.orderId)) return update(event.orderId, event.newStatus as OrderStatus)
    // The feed doesn't say the district. An agent also hears of orders that aren't theirs.
    if (!event.created && !isAdmin) return
    heard.current++
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void reload(), 400)
  }, [isAdmin, reload, update])

  return { open, failed, update, follow }
}
