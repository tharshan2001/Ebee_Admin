import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { GlideHighlight } from '@/components/ui/glide-highlight'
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
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <BalanceMismatchBanner />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Customer money" className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {TABS.map(t => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
              onClick={() => setParams(t.key === 'owes' ? {} : { tab: t.key }, { replace: true })}
              className={cn('relative isolate h-7 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab === t.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {tab === t.key && <GlideHighlight group="customer-money" />}
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{current.hint}</p>
      </div>
      <div role="tabpanel" className="flex min-h-0 flex-1 flex-col">
        <Suspense fallback={<div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-64" /></div>}>
          {tab === 'owes' ? <CustomerDues /> : tab === 'advances' ? <CustomerAdvance /> : <AgingReport />}
        </Suspense>
      </div>
    </div>
  )
}
