import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
import { PlusIcon } from '@animateicons/react/lucide'
import BeeMascot from '@/components/assistant/BeeMascot'

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'last_quarter', label: 'Last Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'all', label: 'All Time' },
]

interface DashboardHeaderProps {
  period: string
  onPeriodChange: (p: string) => void
}

export default function DashboardHeader({ period, onPeriodChange }: DashboardHeaderProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  return (
    <section className="relative flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight leading-tight font-display">
            {(() => {
              const hour = new Date().getHours()
              if (hour < 12) return 'Good morning'
              if (hour < 18) return 'Good afternoon'
              return 'Good evening'
            })()}
            {user?.name?.split(' ')[0] ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Figures for {(PERIOD_OPTIONS.find(o => o.value === period)?.label ?? 'This Month').toLowerCase()}
          </p>
        </div>
        <BeeMascot className="h-28 shrink-0" />
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" className="gap-1.5 h-7 text-xs" onClick={() => navigate('/orders/quick')}>
          <PlusIcon className="h-3.5 w-3.5" /> Quick Order
        </Button>
        <Select value={period} onValueChange={(v) => v && onPeriodChange(v)}>
          <SelectTrigger aria-label="Select period" className="h-7 w-[130px] text-xs">
            {PERIOD_OPTIONS.find(o => o.value === period)?.label}
          </SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </section>
  )
}
