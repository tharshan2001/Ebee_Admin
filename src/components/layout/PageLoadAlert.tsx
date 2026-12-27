import { CircleAlert } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { usePageFailed } from '@/lib/pageLoad'

/** Says that part of the open page is missing, so an empty list is not read as "there is nothing". */
export function PageLoadAlert({ className = '' }: { className?: string }) {
  useLocation() // Look again on every page change.
  const failed = usePageFailed()
  if (!failed) return null
  return (
    <div role="alert" data-testid="page-load-alert" className={`mb-4 flex shrink-0 items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 ${className}`}>
      <CircleAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      <p className="flex-1 text-sm text-foreground">Some of this page couldn’t load, so what you see here may be incomplete.</p>
      <Button size="sm" variant="outline" className="h-8" onClick={() => window.location.reload()}>Try again</Button>
    </div>
  )
}
