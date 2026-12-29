import { isServerFailure } from '@/lib/pageLoad'
import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Package, ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { productService, type StockMovementResponse } from '../services/productService'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDate = (d: string) => DATE_FORMATTER.format(new Date(d))

const STOCK_MOVEMENT_LABELS: Record<string, string> = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
  RETURN: 'Return',
  DAMAGE: 'Damaged',
  PURCHASE: 'Purchase',
  OPENING: 'Opening stock',
  RESERVE: 'Reserve',
  RELEASE: 'Release',
  TRANSFER_OUT: 'Moved out',
  TRANSFER_IN: 'Moved in',
  PRODUCTION_IN: 'Made',
  PRODUCTION_OUT: 'Used to make',
}

const PAGE_SIZE = 10

function PaginationBar({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 0) return null
  return (
    <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5">
      <p>Page {page + 1} of {totalPages}</p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)} className="h-8">
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} className="h-8">
          Next
        </Button>
      </div>
    </div>
  )
}

export default function ProductStockHistoryPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [productName, setProductName] = useState('')
  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState<StockMovementResponse[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    productService.getProductById(id)
      .then((product) => setProductName(product.name))
      .catch((err: unknown) => { if (!isServerFailure(err)) navigate('/products', { replace: true }) })
      .finally(() => setLoading(false))
  }, [id, navigate])

  useEffect(() => {
    if (!id) return

    setHistoryLoading(true)
    productService.getStockHistory(id, page, PAGE_SIZE)
      .then((res) => {
        setHistory(res.content)
        setTotalPages(res.totalPages)
      })
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false))
  }, [id, page])

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-4 shrink-0">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex-1 space-y-2">
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between gap-3 pb-4 shrink-0">
        <div className="flex items-center gap-1.5">
          <button aria-label="Back to product" onClick={() => navigate(`/products/${id}`)} className="flex items-center justify-center size-7 rounded-md border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
            <ChevronRightIcon size={12} className="rotate-180" />
          </button>
          <div className="flex items-center gap-1 text-sm">
            <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">Products</button>
            <ChevronRightIcon size={10} className="text-muted-foreground/40" />
            <button onClick={() => navigate(`/products/${id}`)} className="text-muted-foreground hover:text-foreground transition-colors">{productName}</button>
            <ChevronRightIcon size={10} className="text-muted-foreground/40" />
            <span className="text-foreground font-medium">Stock History</span>
          </div>
        </div>
        <Button size="sm" variant="outline" className="h-7 text-xs gap-1 rounded-md" onClick={() => navigate(`/products/${id}`)}>
          Back to Product
        </Button>
      </div>

      <Card className="border border-border flex-1 min-h-0 flex flex-col overflow-hidden">
        <CardContent className="p-0 flex-1 min-h-0 flex flex-col">
          <div className="overflow-y-auto flex-1">
            <DataTable
            rows={history.map((movement) => {
          const isReservedMovement = movement.movementType === 'RESERVE' || movement.movementType === 'RELEASE'
          const displayChange = isReservedMovement && movement.reservedQuantityAfter != null && movement.reservedQuantityBefore != null
                      ? movement.reservedQuantityAfter - movement.reservedQuantityBefore
                      : movement.quantityChange
          const isIn = displayChange > 0
          return { movement, isReservedMovement, displayChange, isIn }
        })}
            getRowKey={({ movement }) => movement.id}
            loading={historyLoading}
            empty={
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Package size={24} className="mx-auto text-muted-foreground/20 mb-2" />
                No stock history found
              </div>
            }
            columns={[
              { id: 'date', header: 'Date', className: 'text-sm text-muted-foreground whitespace-nowrap',
                cell: ({ movement }) => (
                  <>
                    {formatDate(movement.createdAt)}
                  </>
                ) },
              { id: 'quantity', header: 'Quantity', align: 'right', className: ({ isReservedMovement, isIn }) => cn('px-5 py-3 text-sm font-semibold tabular-nums text-right', isReservedMovement ? 'text-amber-700' : isIn ? 'text-emerald-700' : 'text-red-600'),
                cell: ({ displayChange }) => (
                  <>
                    {displayChange}
                  </>
                ) },
              { id: 'type', header: 'Type',
                cell: ({ movement, isReservedMovement, isIn }) => (
                  <>
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-md', isReservedMovement ? 'bg-amber-50 text-amber-700' : isIn ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600')}>
                      {STOCK_MOVEMENT_LABELS[movement.movementType] || movement.movementType}
                    </span>
                  </>
                ) },
              { id: 'by', header: 'By', className: 'text-sm text-foreground',
                cell: ({ movement }) => (
                  <>
                    {movement.createdByName || <span className="text-muted-foreground/40">—</span>}
                  </>
                ) },
              { id: 'notes', header: 'Notes', className: 'text-sm text-muted-foreground truncate max-w-[200px]',
                cell: ({ movement }) => (
                  <>
                    {movement.notes || <span className="text-muted-foreground/40">—</span>}
                  </>
                ) },
            ]}
          />
          </div>
          <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>
  )
}
