import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props { page: number; pages: number; from: number; to: number; total: number; setPage: (page: number) => void }

export function TablePager({ page, pages, from, to, total, setPage }: Props) {
  return (
    <div className="flex shrink-0 items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
      <span className="tabular-nums">{total > 0 && <>{from}–{to} of {total}</>}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums">Page {page + 1} of {pages}</span>
        <Button variant="outline" size="sm" className="h-7 px-2" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="sm" className="h-7 px-2" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
