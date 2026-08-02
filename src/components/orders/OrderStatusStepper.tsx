import { Check, Clock, Package, Truck, CircleCheck, XCircle, Undo2, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { OrderStatus } from '@/services/orderService'

const HAPPY_PATH: { status: OrderStatus; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { status: 'PENDING', label: 'Pending', icon: Clock },
  { status: 'CONFIRMED', label: 'Confirmed', icon: Check },
  { status: 'PROCESSING', label: 'Processing', icon: Package },
  { status: 'SHIPPED', label: 'Shipped', icon: Truck },
  { status: 'DELIVERED', label: 'Delivered', icon: CircleCheck },
]

const TERMINAL_STYLES: Record<string, { icon: React.ComponentType<{ className?: string }>; label: string; color: string; bg: string }> = {
  CANCELLED: { icon: XCircle, label: 'Cancelled', color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  RETURNED: { icon: Undo2, label: 'Returned', color: 'text-gray-600', bg: 'bg-gray-50 border-gray-200' },
  RETURN_EXCHANGE: { icon: Undo2, label: 'Return Exchange', color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  FAILED: { icon: AlertTriangle, label: 'Failed', color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
}

interface Props {
  currentStatus: OrderStatus
  className?: string
}

export default function OrderStatusStepper({ currentStatus, className }: Props) {
  const isTerminal = currentStatus === 'CANCELLED' || currentStatus === 'RETURNED' || currentStatus === 'RETURN_EXCHANGE' || currentStatus === 'FAILED'
  const currentIdx = HAPPY_PATH.findIndex(s => s.status === currentStatus)

  if (isTerminal) {
    const t = TERMINAL_STYLES[currentStatus]
    const Icon = t.icon
    return (
      <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg border', t.bg, className)}>
        <Icon className={cn('h-4 w-4', t.color)} />
        <span className={cn('text-xs font-semibold', t.color)}>{t.label}</span>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-0', className)}>
      {HAPPY_PATH.map((step, i) => {
        const isCompleted = currentIdx >= 0 && i < currentIdx
        const isCurrent = i === currentIdx
        const isFuture = currentIdx < 0 || i > currentIdx
        const Icon = step.icon

        return (
          <div key={step.status} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'flex size-7 items-center justify-center rounded-full border-2 transition-colors',
                  isCompleted && 'bg-brand-green border-brand-green text-white',
                  isCurrent && 'bg-brand-green/10 border-brand-green text-brand-green ring-2 ring-brand-green/20',
                  isFuture && 'bg-muted border-border text-muted-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <span
                className={cn(
                  'text-[10px] font-medium leading-none',
                  isCurrent && 'text-brand-green font-semibold',
                  isCompleted && 'text-foreground',
                  isFuture && 'text-muted-foreground'
                )}
              >
                {step.label}
              </span>
            </div>
            {i < HAPPY_PATH.length - 1 && (
              <div
                className={cn(
                  'h-px w-8 mx-1 mb-4',
                  isCompleted ? 'bg-brand-green' : 'bg-border'
                )}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
