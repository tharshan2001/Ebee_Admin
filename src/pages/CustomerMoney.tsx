import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { BalanceMismatchBanner } from '@/components/finance/BalanceCheck'
import { cn } from '@/lib/utils'

const CustomerDues = lazy(() => import('./CustomerDues'))
const CustomerAdvance = lazy(() => import('./CustomerAdvance'))
const AgingReport = lazy(() => import('./AgingReport'))

const TABS = [
  { key: 'owes', label: 'Who owes', hint: 'Customers with unpaid orders: take payments, adjust, set credit limits.' },
  { key: 'advances', label: 'Advances', hint: 'Money customers paid ahead: add an advance or use it on their unpaid orders.' },
  { key: 'aging', label: 'Aging', hint: 'How long unpaid amounts have been owed, per customer.' },
] as const
type TabKey = typeof TABS[number]['key']

/** Money customers owe us or hold with us: dues, advances and aging, in one place. */
export default function CustomerMoney() {
  const [params, setParams] = useSearchParams()
  const tab: TabKey = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') as TabKey : 'owes'
  const current = TABS.find(t => t.key === tab)!

  return (
    <div className="space-y-5">
      <BalanceMismatchBanner />
      <div className="flex items-center justify-between gap-4">
        <div role="tablist" aria-label="Customer money" className="flex gap-1">
          {TABS.map(t => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
              onClick={() => setParams(t.key === 'owes' ? {} : { tab: t.key }, { replace: true })}
              className={cn('h-8 px-3 rounded-lg border text-sm transition-colors',
                tab === t.key ? 'border-primary/40 bg-primary/8 text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{current.hint}</p>
      </div>
      <div role="tabpanel">
        <Suspense fallback={<div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-64" /></div>}>
          {tab === 'owes' ? <CustomerDues /> : tab === 'advances' ? <CustomerAdvance /> : <AgingReport />}
        </Suspense>
      </div>
    </div>
  )
}
