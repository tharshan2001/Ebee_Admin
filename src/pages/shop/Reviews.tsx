import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { toast } from '@/lib/toast'
import { shopSettingsService, problemOf, type ShopReview } from '@/services/shopSettingsService'

export default function Reviews() {
  const [list, setList] = useState<ShopReview[]>([])
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => shopSettingsService.reviews(page)
    .then((r) => { setList(r.content); setPages(r.totalPages) })
    .catch((err) => toast.error(problemOf(err, 'Could not load the reviews')))
    .finally(() => setLoading(false)), [page])
  useEffect(() => { load() }, [load])

  const toggle = async (review: ShopReview) => {
    try {
      await shopSettingsService.hideReview(review.id, !review.hidden)
      await load()
      toast.success(review.hidden ? 'Shown on the shop' : 'Hidden from the shop')
    } catch (err) {
      toast.error(problemOf(err, 'Could not change it'))
    }
  }

  return (
    <div className="space-y-3">
      <DataTable
        rows={list}
        getRowKey={(r) => r.id}
        loading={loading}
        empty={<p className="py-12 text-center text-sm text-muted-foreground">No reviews yet. Buyers can write one after delivery.</p>}
        columns={[
          { id: 'product', header: 'Product', cell: (r) => <><p className="font-medium">{r.productName}</p><p className="text-xs text-muted-foreground">{r.itemCode}</p></> },
          { id: 'by', header: 'By', cell: (r) => <><p>{r.customerName ?? 'No name'}</p><p className="text-xs text-muted-foreground">{r.customerPhone}</p></> },
          { id: 'stars', header: 'Stars', width: 'w-[70px]', cell: (r) => <span className="tabular-nums">{r.rating} / 5</span> },
          { id: 'words', header: 'Comment', cell: (r) => <span className={r.hidden ? 'text-muted-foreground' : ''}>{r.comment}</span> },
          { id: 'hide', header: '', width: 'w-[90px]', cell: (r) => (
            <Button size="sm" variant="outline" onClick={() => toggle(r)}>{r.hidden ? 'Show' : 'Hide'}</Button>
          ) },
        ]}
      />
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="tabular-nums text-muted-foreground">{page + 1} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  )
}
