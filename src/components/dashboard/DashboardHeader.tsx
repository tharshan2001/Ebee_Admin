import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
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
    <section className="relative flex items-center justify-between pb-6">
      <div className="flex items-center gap-4">
        <div className="pl-4">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight leading-tight font-display">
            {(() => {
              const hour = new Date().getHours()
              if (hour < 5)  return "Can't sleep?"
              if (hour < 8)  return 'Good morning, early bird'
              if (hour < 12) return 'Good morning'
              if (hour < 14) return 'Good afternoon'
              if (hour < 18) return 'Hello again'
              if (hour < 22) return 'Good evening'
              return 'Hi night owl'
            })()},{' '}
            <span>{user?.name?.split(' ')[0] || 'there'}</span>!
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Here&rsquo;s your business overview for today
          </p>
        </div>
        <BeeMascot className="h-28 shrink-0" />
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" className="gap-1.5 h-7 text-xs" onClick={() => navigate('/orders/quick')}>
          <PlusIcon className="h-3.5 w-3.5" /> Quick Order
        </Button>
        <select
          value={period}
          onChange={(e) => onPeriodChange(e.target.value)}
          aria-label="Select period"
          className="h-7 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
        >
          {PERIOD_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    </section>
  )
}
