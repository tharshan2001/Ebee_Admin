import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Plus } from 'lucide-react'
import BeeMascot from '@/components/assistant/BeeMascot'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import DashboardAttention from './DashboardAttention'
import { PERIODS, periodOf, type PeriodKey } from './periods'

/** How many periods the menu shows before "More". */
const SHOWN = 4

const greeting = (hour: number) => hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

export default function DashboardHeader({ period, onPeriodChange }: { period: PeriodKey; onPeriodChange: (period: PeriodKey) => void }) {
  const { user } = useAuth()
  const [more, setMore] = useState(false)
  const all = more || PERIODS.findIndex(p => p.key === period) >= SHOWN
  const first = user?.name?.split(' ')[0]
  const item = ({ key, name }: typeof PERIODS[number]) => (
    <DropdownMenuRadioItem key={key} value={key} closeOnClick className="h-8.5 rounded-lg pl-2.5 data-checked:font-semibold">{name}</DropdownMenuRadioItem>
  )

  return (
    <div className="flex items-center gap-4">
      <BeeMascot className="h-28 shrink-0" />
      <p className="flex-1 text-xl font-semibold tracking-tight">{greeting(new Date().getHours())}{first ? `, ${first}` : ''}</p>
      <DashboardAttention />
      <Link to="/orders/quick" className={buttonVariants()}><Plus aria-hidden="true" /> Quick order</Link>
      <DropdownMenu onOpenChange={open => { if (open) setMore(false) }}>
        <DropdownMenuTrigger render={<Button variant="outline" className="min-w-34 justify-between px-4" />}>
          <span><span className="sr-only">Period: </span>{periodOf(period).name}</span>
          <ChevronDown aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-48 p-1.5">
          <DropdownMenuRadioGroup value={period} onValueChange={value => onPeriodChange(value as PeriodKey)}>
            {PERIODS.slice(0, SHOWN).map(item)}
            <DropdownMenuSeparator />
            {all && PERIODS.slice(SHOWN).map(item)}
          </DropdownMenuRadioGroup>
          {!all && (
            <DropdownMenuItem closeOnClick={false} onClick={() => setMore(true)} className="h-8.5 justify-between rounded-lg px-2.5">
              More <ChevronDown aria-hidden="true" />
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
