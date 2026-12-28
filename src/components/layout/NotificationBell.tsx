import { RollingCount } from '@/components/ui/rolling-count'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { Coins, Clock } from 'lucide-react'
import { BellIcon, CheckIcon, ShoppingCartIcon, UserRoundIcon } from '@animateicons/react/lucide'
import { formatDistanceToNow } from 'date-fns'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { alertService, type Alert } from '@/services/alertService'
import { cn } from '@/lib/utils'

function getAlertMeta(alert: Alert) {
  const referenceIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    order: ShoppingCartIcon,
    agent: UserRoundIcon,
    commission: Coins,
    reminder: Clock,
  }
  return { Icon: referenceIcons[alert.referenceType] || BellIcon }
}

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04, delayChildren: 0.1 } },
}

const staggerItem = {
  hidden: { opacity: 0, y: -8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' as const } },
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)
  // Goes up once for each new alert after the first check, and each step swings the bell.
  const [swings, setSwings] = useState(0)
  const lastCount = useRef<number | null>(null)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [onlyUnread, setOnlyUnread] = useState(false)

  const fetchUnreadCount = useCallback(async () => {
    try {
      const count = await alertService.getUnreadCount()
      if (lastCount.current !== null && count > lastCount.current) setSwings(n => n + 1)
      lastCount.current = count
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
    fetchUnreadCount() // eslint-disable-line react-hooks/set-state-in-effect
    const interval = setInterval(fetchUnreadCount, 30000)
    return () => clearInterval(interval)
  }, [fetchUnreadCount])

  useEffect(() => {
    if (open) fetchAlerts() // eslint-disable-line react-hooks/set-state-in-effect
  }, [open, fetchAlerts])

  // A new alert shows at once; the half-minute check above covers a dropped connection.
  useLiveSignal('/user/queue/alerts', () => {
    fetchUnreadCount()
    if (open) fetchAlerts()
  })

  const markAsRead = async (id: string) => {
    try {
      await alertService.markAsRead(id)
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, isRead: true } : a))
      setUnreadCount(prev => Math.max(0, prev - 1))
      if (lastCount.current) lastCount.current -= 1
    } catch {
      // silent
    }
  }

  const handleAlertClick = (alert: Alert) => {
    if (!alert.isRead) markAsRead(alert.id)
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

  const displayAlerts = onlyUnread ? alerts.filter(a => !a.isRead) : alerts
  const isEmpty = alerts.length === 0
  const isFilteredEmpty = onlyUnread && displayAlerts.length === 0 && !isEmpty

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className="relative" aria-label="View notifications" />}>
        <motion.span key={swings} className="flex origin-top" animate={swings ? { rotate: [0, -16, 12, -7, 0] } : undefined} transition={{ duration: 0.5 }}>
          <BellIcon className="h-5 w-5" />
        </motion.span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-2 z-10 flex min-w-5 h-5 items-center justify-center rounded-full bg-destructive text-xs text-destructive-foreground px-1 leading-none">
            <RollingCount value={unreadCount > 99 ? '99+' : unreadCount} />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[480px] p-0">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">Notifications</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs px-1.5 py-0 h-5">
                {unreadCount}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="unread-only"
              checked={onlyUnread}
              onCheckedChange={setOnlyUnread}
            />
            <Label htmlFor="unread-only" className="text-xs text-muted-foreground cursor-pointer">
              Unread only
            </Label>
          </div>
        </div>

        <div className="max-h-[380px] overflow-y-auto">
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex gap-3">
                  <div className="h-8 w-8 shrink-0 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-3/4 rounded bg-muted" />
                    <div className="h-2.5 w-1/2 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BellIcon className="h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium text-foreground">No notifications</p>
              <p className="mt-0.5 text-xs text-muted-foreground">You have no notifications at this time</p>
            </div>
          ) : isFilteredEmpty ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <CheckIcon className="h-5 w-5 text-primary" />
              </div>
              <p className="mt-3 text-sm font-medium text-foreground">No new notifications</p>
              <p className="mt-0.5 text-xs text-muted-foreground">No new notifications</p>
            </div>
          ) : (
            <motion.ul
              role="list"
              className="divide-y divide-border"
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
            >
              <AnimatePresence>
                {displayAlerts.map((alert) => {
                  const { Icon } = getAlertMeta(alert)
                  return (
                    <motion.li
                      key={alert.id}
                      variants={staggerItem}
                      layout
                      exit={{ opacity: 0, height: 0, margin: 0, padding: 0 }}
                      className={cn(
                        'group relative cursor-pointer transition-colors hover:bg-muted/50',
                        !alert.isRead && 'bg-muted/30'
                      )}
                      onClick={() => handleAlertClick(alert)}
                    >
                      <div className="flex items-start gap-3 px-5 py-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className={cn("min-w-0 flex-1", alert.isRead && "opacity-50")}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <span className={cn(
                                'text-sm leading-snug',
                                !alert.isRead ? 'font-semibold text-foreground' : 'text-foreground'
                              )}>
                                {alert.title}
                              </span>
                              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                                {alert.message}
                              </p>
                            </div>
                          </div>
                          <span className="mt-1.5 block text-xs text-muted-foreground">
                            {getRelativeTime(alert.createdAt)}
                          </span>
                        </div>
                        {!alert.isRead && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                        )}
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </motion.ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
