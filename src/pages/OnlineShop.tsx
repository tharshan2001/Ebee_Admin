import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const DeliveryFees = lazy(() => import('./shop/DeliveryFees'))
const Vouchers = lazy(() => import('./shop/Vouchers'))
const Banners = lazy(() => import('./shop/Banners'))
const Reviews = lazy(() => import('./shop/Reviews'))

const TABS = [
  { key: 'delivery', label: 'Delivery fees', hint: 'Added to online orders. A district left at 0 is free.', Panel: DeliveryFees },
  { key: 'vouchers', label: 'Vouchers', hint: 'Codes customers type in the cart for money off.', Panel: Vouchers },
  { key: 'banners', label: 'Banners', hint: 'The pictures and messages at the top of the shop.', Panel: Banners },
  { key: 'reviews', label: 'Reviews', hint: 'What buyers said. Hide one to take it off the shop.', Panel: Reviews },
] as const

/** Settings for buy.ebee.lk. */
export default function OnlineShop() {
  const [params, setParams] = useSearchParams()
  const current = TABS.find(t => t.key === params.get('tab')) ?? TABS[0]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Online shop" className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {TABS.map(t => (
            <button key={t.key} type="button" role="tab" aria-selected={current.key === t.key}
              onClick={() => setParams(t.key === 'delivery' ? {} : { tab: t.key }, { replace: true })}
              className={cn('h-7 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                current.key === t.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{current.hint}</p>
      </div>
      <div role="tabpanel" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <Suspense fallback={<div className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>}>
          <current.Panel />
        </Suspense>
      </div>
    </div>
  )
}
