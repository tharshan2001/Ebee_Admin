import { Suspense, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

/** Frame for one online shop page: scrolls on its own and shows a placeholder while the page loads. */
export function ShopPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>}>
        {children}
      </Suspense>
    </div>
  )
}
