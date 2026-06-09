import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Bell, Check, ShoppingCart, UserRound, Coins, Clock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { alertService, type Alert } from '@/services/alertService'
import { cn } from '@/lib/utils'

export default function NotificationBell() {
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const fetchUnreadCount = useCallback(async () => {
    try {
      const count = await alertService.getUnreadCount()
      setUnreadCount(count)
    } catch {
      // silent
    }
  }, [])

  const fetchAlerts = useCallback(async () => {
    setLoading(true)
    try {
      const size = Math.min(Math.max(5, unreadCount), 50)
      const data = await alertService.getAlerts(0, size)
      setAlerts(data)
    } catch {
      setAlerts([])
    } finally {
      setLoading(false)
    }
  }, [unreadCount])

  useEffect(() => {
    fetchUnreadCount()
    const interval = setInterval(fetchUnreadCount, 30000)
    return () => clearInterval(interval)
  }, [fetchUnreadCount])

  useEffect(() => {
    if (open) fetchAlerts()
  }, [open, fetchAlerts])

  const markAsRead = async (id: string) => {
    try {
      await alertService.markAsRead(id)
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, isRead: true } : a))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch {
      // silent
    }
  }

  const handleAlertClick = (alert: Alert) => {
    if (!alert.isRead) markAsRead(alert.id)
    else setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, isRead: true } : a))
    setOpen(false)

    switch (alert.referenceType) {
      case 'order':
        navigate('/orders')
        break
      case 'agent':
        navigate('/agents')
        break
      case 'commission':
        navigate('/commissions')
        break
      case 'reminder':
        navigate('/calendar')
        break
    }
  }

  const getRelativeTime = (dateStr: string) => {
    const date = new Date(dateStr)
    if (isNaN(date.getTime())) return ''
    return formatDistanceToNow(date, { addSuffix: true })
  }

  const getAlertMeta = (alert: Alert) => {
    switch (alert.referenceType) {
      case 'order':
        return { Icon: ShoppingCart }
      case 'agent':
        return { Icon: UserRound }
      case 'commission':
        return { Icon: Coins }
      case 'reminder':
        return { Icon: Clock }
      default:
        return { Icon: Bell }
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="relative -m-2.5 p-2.5 text-steel hover:text-ink">
        <span className="sr-only">View notifications</span>
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <motion.div
            key={unreadCount}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <Badge variant="destructive" className="absolute -right-1.5 -top-1.5 min-w-5 px-1 text-[10px] leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          </motion.div>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[360px] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold text-foreground">Notifications</span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation()
                try {
                  await alertService.markAllAsRead()
                  setAlerts(prev => prev.map(a => ({ ...a, isRead: true })))
                  setUnreadCount(0)
                } catch {
                  // silent
                }
              }}
              className="text-xs font-medium text-brand-yellow hover:text-brand-yellow/80"
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="max-h-[360px] overflow-y-auto">
          {loading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2.5 w-1/2" />
                </div>
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Bell className="h-8 w-8 text-steel/50" />
              <p className="mt-2 text-sm text-steel">No notifications</p>
            </div>
          ) : (
            <motion.ul
              role="list"
              className="divide-y divide-border"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              {alerts.map((alert, index) => {
                const meta = getAlertMeta(alert)
                return (
                  <motion.li
                    key={alert.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04, duration: 0.15 }}
                    onClick={() => handleAlertClick(alert)}
                    className={cn(
                      'group/item flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-surface',
                      !alert.isRead && 'bg-surface/50'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <meta.Icon className="mt-0.5 h-4 w-4 shrink-0 text-steel" />
                          <p
                            className={cn(
                              'text-sm leading-snug',
                              !alert.isRead ? 'font-semibold text-foreground' : 'text-foreground'
                            )}
                          >
                            {alert.title}
                          </p>
                        </div>
                        {!alert.isRead && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-yellow" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-steel">{alert.message}</p>
                      <p className="mt-1 text-[11px] text-stone">
                        {getRelativeTime(alert.createdAt)}
                      </p>
                    </div>
                    {!alert.isRead && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          markAsRead(alert.id)
                        }}
                        className="mt-1 shrink-0 rounded p-1 text-steel opacity-0 transition-opacity group-hover/item:opacity-100 hover:text-foreground"
                      >
                        <span className="sr-only">Mark as read</span>
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </motion.li>
                )
              })}
            </motion.ul>
          )}
        </div>

      </PopoverContent>
    </Popover>
  )
}
