import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** A pager that sits in a card's header, so paging costs no height. Hidden when everything fits on one page. */
export function CardPager({ label, page, size, total, onPage }: {
  label: string
  page: number
  size: number
  total: number
  onPage: (page: number) => void
}) {
  if (total <= size) return null
  const pages = Math.ceil(total / size)
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="tabular-nums">{page * size + 1}–{Math.min(total, (page + 1) * size)} of {total}</span>
      <Button variant="outline" size="sm" className="h-7 px-2" aria-label={`Previous ${label} page`} disabled={page === 0} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="h-3.5 w-3.5" />
      </Button>
      <Button variant="outline" size="sm" className="h-7 px-2" aria-label={`Next ${label} page`} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        <ChevronRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}
