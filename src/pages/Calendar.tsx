import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  subMonths,
  addDays,
  subDays,
  isSameMonth,
  isToday,
  isValid,
  parseISO,
} from 'date-fns'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { EmptyState } from '@/components/ui/empty-state'
import { Clock, CalendarDays, CheckCircle2, Circle, AlertCircle } from 'lucide-react'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { reminderService } from '@/services/reminderService'
import ReminderDialog from '@/components/calendar/ReminderDialog'
import type { Reminder } from '@/types/reminder'
import { toast } from '@/lib/toast'

const todayStr = () => format(new Date(), 'yyyy-MM-dd')

const priorityConfig: Record<string, { icon: typeof AlertCircle; color: string; label: string }> = {
  HIGH: { icon: AlertCircle, color: 'text-destructive', label: 'High' },
  MEDIUM: { icon: AlertCircle, color: 'text-brand-yellow-deep', label: 'Medium' },
  LOW: { icon: Circle, color: 'text-muted-foreground', label: 'Low' },
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function formatTime(time?: string) {
  if (!time) return 'All day'
  const [h, m] = time.split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour % 12 || 12
  return `${h12}:${m} ${ampm}`
}

function getPriorityBadge(priority: string) {
  if (priority === 'HIGH') return 'bg-red-100 text-red-800'
  if (priority === 'MEDIUM') return 'bg-yellow-100 text-yellow-800'
  return 'bg-gray-100 text-gray-500'
}

export default function Calendar() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null)
  const [dialogDate, setDialogDate] = useState('')

  const view = (searchParams.get('view') as 'month' | 'week' | 'day') || 'month'
  const dateStr = searchParams.get('date') || todayStr()
  const parsed = useMemo(() => parseISO(dateStr), [dateStr])
  const currentDate = useMemo(() => isValid(parsed) ? parsed : new Date(), [parsed])

  const updateParams = useCallback((updates: Record<string, string>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    })
  }, [setSearchParams])

  const monthStart = useMemo(() => startOfMonth(currentDate), [currentDate])
  const monthEnd = useMemo(() => endOfMonth(currentDate), [currentDate])

  const calendarDays = useMemo(() => {
    const start = startOfWeek(monthStart, { weekStartsOn: 0 })
    const end = endOfWeek(monthEnd, { weekStartsOn: 0 })
    return eachDayOfInterval({ start, end })
  }, [monthStart, monthEnd])

  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 0 })
    const end = endOfWeek(currentDate, { weekStartsOn: 0 })
    return eachDayOfInterval({ start, end })
  }, [currentDate])

  const fetchReminders = useCallback(async () => {
    setLoading(true)
    const startDate = format(monthStart, 'yyyy-MM-dd')
    const endDate = format(monthEnd, 'yyyy-MM-dd')
    try {
      const data = await reminderService.getReminders(startDate, endDate)
      setReminders(data)
    } catch {
      toast.error('Could not load reminders.')
    } finally {
      setLoading(false)
    }
  }, [monthStart, monthEnd])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const startDate = format(monthStart, 'yyyy-MM-dd')
      const endDate = format(monthEnd, 'yyyy-MM-dd')
      try {
        const data = await reminderService.getReminders(startDate, endDate)
        if (!cancelled) setReminders(data)
      } catch {
        if (!cancelled) toast.error('Could not load reminders.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [monthStart, monthEnd])

  const weekReminders = useMemo(
    () => weekDays.map((d) => {
      const ds = format(d, 'yyyy-MM-dd')
      return { date: d, reminders: reminders.filter((r) => r.reminderDate === ds) }
    }),
    [weekDays, reminders]
  )

  const navigate = (dir: 'prev' | 'next') => {
    const next = dir === 'prev' ? subMonths(currentDate, 1) : addMonths(currentDate, 1)
    updateParams({ date: format(next, 'yyyy-MM-dd') })
  }

  const navigateDay = (dir: 'prev' | 'next') => {
    const next = dir === 'prev' ? subDays(currentDate, 1) : addDays(currentDate, 1)
    updateParams({ date: format(next, 'yyyy-MM-dd') })
  }

  const handleDayClick = (day: Date) => {
    updateParams({ date: format(day, 'yyyy-MM-dd'), view: 'day' })
  }

  const handleNewReminder = (date?: string) => {
    setEditingReminder(null)
    setDialogDate(date || todayStr())
    setDialogOpen(true)
  }

  const handleEditReminder = (reminder: Reminder) => {
    setEditingReminder(reminder)
    setDialogDate(reminder.reminderDate)
    setDialogOpen(true)
  }

  const remindersForDay = (day: Date) => {
    const ds = format(day, 'yyyy-MM-dd')
    return reminders.filter((r) => r.reminderDate === ds)
  }

  const handleQuickComplete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      await reminderService.completeReminder(id)
      toast.success('Reminder completed')
      setReminders((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: 'COMPLETED' as const, completedAt: new Date().toISOString() } : r
        )
      )
    } catch {
      toast.error('Could not complete reminder.')
    }
  }

  const renderMonthView = () => (
    <div>
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {calendarDays.map((day, i) => {
          const dayReminders = remindersForDay(day)
          const inMonth = isSameMonth(day, currentDate)
          const today = isToday(day)
          return (
            <button
              key={i}
              onClick={() => handleDayClick(day)}
              className={cn(
                'relative flex flex-col items-start gap-0.5 border-b border-r border-border p-1.5 text-left transition-colors hover:bg-muted/50 min-h-24',
                !inMonth && 'bg-muted/20'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs',
                  today && 'bg-primary text-primary-foreground font-semibold',
                  !today && inMonth && 'text-foreground',
                  !today && !inMonth && 'text-muted-foreground'
                )}
              >
                {format(day, 'd')}
              </span>
              <div className="w-full space-y-0.5">
                {dayReminders.slice(0, 3).map((r) => (
                  <div
                    key={r.id}
                    className={cn(
                      'flex items-center gap-1 rounded px-1 py-0.5 text-xs leading-tight truncate',
                      r.status === 'COMPLETED'
                        ? 'bg-muted text-muted-foreground line-through'
                        : getPriorityBadge(r.priority)
                    )}
                  >
                    {r.status === 'COMPLETED' ? (
                      <CheckCircle2 className="h-2.5 w-2.5 shrink-0 text-emerald-500" />
                    ) : (
                      <button
                        onClick={(e) => handleQuickComplete(e, r.id)}
                        className={cn('h-1.5 w-1.5 shrink-0 rounded-full hover:scale-150 transition-transform', r.priority === 'HIGH' ? 'bg-destructive' : r.priority === 'MEDIUM' ? 'bg-brand-yellow-deep' : 'bg-steel')}
                      />
                    )}
                    <span className="truncate">{r.title}</span>
                  </div>
                ))}
                {dayReminders.length > 3 && (
                  <span className="text-xs text-muted-foreground px-1">
                    +{dayReminders.length - 3} more
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderWeekView = () => (
    <div>
      <div className="grid grid-cols-7 border-b border-border">
        {weekDays.map((day) => (
          <div key={day.toISOString()} className="py-2 text-center">
            <div className="text-xs text-muted-foreground">{format(day, 'EEE')}</div>
            <div
              className={cn(
                'mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm',
                isToday(day) && 'bg-primary text-primary-foreground font-semibold',
                !isToday(day) && 'text-foreground'
              )}
            >
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {weekReminders.map(({ date: day, reminders: dayReminders }) => (
          <div key={day.toISOString()} className="flex min-h-16">
            <div className="w-20 shrink-0 border-r border-border px-2 py-2 text-xs text-muted-foreground">
              {format(day, 'MMM d')}
            </div>
            <div className="flex-1 px-3 py-2 space-y-1">
              {dayReminders.length === 0 && (
                <EmptyState icon={AlertCircle} title="No reminders" size="sm" className="py-1" />
              )}
              {dayReminders.map((r) => (
                <button
                  key={r.id}
                  onClick={() => handleEditReminder(r)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted',
                    r.status === 'COMPLETED' && 'opacity-60'
                  )}
                >
                  {r.status === 'COMPLETED' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <button
                      onClick={(e) => handleQuickComplete(e, r.id)}
                      className={cn('h-2 w-2 shrink-0 rounded-full hover:scale-150 transition-transform', r.priority === 'HIGH' ? 'bg-destructive' : r.priority === 'MEDIUM' ? 'bg-brand-yellow-deep' : 'bg-steel')}
                    />
                  )}
                  <Clock className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="text-muted-foreground w-14 shrink-0">{formatTime(r.reminderTime)}</span>
                  <span className={cn('font-medium truncate', r.status === 'COMPLETED' && 'line-through')}>{r.title}</span>
                  {r.category && <Badge variant="outline" className="ml-auto text-[10px]">{r.category}</Badge>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const renderDayView = () => {
    const dayReminders = remindersForDay(currentDate)
    const sorted = [...dayReminders].sort((a, b) => {
      if (!a.reminderTime) return -1
      if (!b.reminderTime) return 1
      return a.reminderTime.localeCompare(b.reminderTime)
    })

    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="divide-y divide-border">
        {sorted.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <CalendarDays className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <EmptyState icon={AlertCircle} title="No reminders for this day" size="sm" />
            <Button
              variant="accent"
              size="sm"
              className="mt-3"
              onClick={() => handleNewReminder(format(currentDate, 'yyyy-MM-dd'))}
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Add Reminder
            </Button>
          </div>
        )}
        {sorted.map((r) => {
          const PriorityIcon = priorityConfig[r.priority].icon
          return (
            <motion.button
              key={r.id}
              variants={staggerItem}
              onClick={() => handleEditReminder(r)}
              className={cn(
                'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50',
                r.status === 'COMPLETED' && 'opacity-60'
              )}
            >
              <div className="pt-0.5">
                {r.status === 'COMPLETED' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <button
                    onClick={(e) => handleQuickComplete(e, r.id)}
                    className="hover:opacity-70 transition-opacity"
                  >
                    <PriorityIcon className={cn('h-4 w-4', priorityConfig[r.priority].color)} />
                  </button>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn('text-sm font-medium truncate', r.status === 'COMPLETED' && 'line-through')}>
                    {r.title}
                  </span>
                  {r.category && (
                    <Badge variant="outline" className="shrink-0 text-[10px]">{r.category}</Badge>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>{formatTime(r.reminderTime)}</span>
                  {r.description && <span className="truncate">· {r.description}</span>}
                </div>
                {r.sendEmail || r.sendSms ? (
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                    {r.sendEmail && <span>📧 Email</span>}
                    {r.sendSms && <span>💬 SMS</span>}
                  </div>
                ) : null}
              </div>
              <Badge className={cn('shrink-0 text-[10px]', getPriorityBadge(r.priority))}>
                {r.priority}
              </Badge>
            </motion.button>
          )
        })}
      </motion.div>
    )
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className="space-y-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-1">
              {Array.from({ length: 7 }).map((_, j) => (
                <Skeleton key={j} className="h-24 flex-1 rounded-md" />
              ))}
            </div>
          ))}
        </div>
      )
    }

    if (view === 'month') return renderMonthView()
    if (view === 'week') return renderWeekView()
    return renderDayView()
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-sm" onClick={() => navigate('prev')}>
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold text-foreground min-w-40 text-center font-display">
            {view === 'day'
              ? format(currentDate, 'EEEE, MMMM d, yyyy')
              : format(currentDate, 'MMMM yyyy')}
          </h2>
          <Button variant="ghost" size="icon-sm" onClick={() => navigate('next')}>
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => updateParams({ date: todayStr() })}>
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {view === 'day' && (
            <div className="flex items-center gap-1 mr-2">
              <Button variant="ghost" size="icon-xs" onClick={() => navigateDay('prev')}>
                <ChevronLeftIcon className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon-xs" onClick={() => navigateDay('next')}>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
          <div className="flex rounded-lg border border-border p-0.5">
            {(['month', 'week', 'day'] as const).map((v) => (
              <button
                key={v}
                onClick={() => updateParams({ view: v })}
                className={cn(
                  'rounded-md px-4 py-2 text-xs font-medium transition-colors',
                  view === v ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground hover:bg-muted'
                )}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <Button variant="accent" size="sm" onClick={() => handleNewReminder()}>
            <PlusIcon className="h-3.5 w-3.5" />
            New
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto rounded-lg border border-border bg-card">
        {renderContent()}
      </div>

      <ReminderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        reminder={editingReminder}
        initialDate={dialogDate}
        onSaved={fetchReminders}
      />
    </div>
  )
}
