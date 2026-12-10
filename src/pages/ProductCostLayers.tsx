import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Package, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { productService, type InventoryLayerResponse } from '../services/productService'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const formatDate = (d: string) => DATE_FORMATTER.format(new Date(d))
const currency = (n: number) => CURRENCY_FORMATTER.format(n)

const PAGE_SIZE = 10

function PaginationBar({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 0) return null
  return (
    <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5">
      <p>Page {page + 1} of {totalPages}</p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)} className="h-8">
          Prev
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} className="h-8">
          Next
        </Button>
      </div>
    </div>
  )
}

export default function ProductCostLayersPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [productName, setProductName] = useState('')
  const [loading, setLoading] = useState(true)
  const [layers, setLayers] = useState<InventoryLayerResponse[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [layersLoading, setLayersLoading] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    productService.getProductById(id)
      .then((product) => setProductName(product.name))
      .catch(() => navigate('/products', { replace: true }))
      .finally(() => setLoading(false))
  }, [id, navigate])

  useEffect(() => {
    if (!id) return

    setLayersLoading(true)
    productService.getInventoryLayers(id, page, PAGE_SIZE)
      .then((res) => {
        setLayers(res.content)
        setTotalPages(res.totalPages)
      })
      .catch(() => setLayers([]))
      .finally(() => setLayersLoading(false))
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
          <button aria-label="Open" onClick={() => navigate(`/products/${id}`)} className="flex items-center justify-center size-7 rounded-md border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
            <ChevronRightIcon size={12} className="rotate-180" />
          </button>
          <div className="flex items-center gap-1 text-sm">
            <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">Products</button>
            <ChevronRightIcon size={10} className="text-muted-foreground/40" />
            <button onClick={() => navigate(`/products/${id}`)} className="text-muted-foreground hover:text-foreground transition-colors">{productName}</button>
            <ChevronRightIcon size={10} className="text-muted-foreground/40" />
            <span className="text-foreground font-medium">Cost Layers</span>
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
            rows={layers}
            getRowKey={(layer) => layer.id}
            loading={layersLoading}
            empty={
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Package size={24} className="mx-auto text-muted-foreground/20 mb-2" />
                No cost layers found
              </div>
            }
            columns={[
              { id: 'layer-id', header: 'Layer ID', className: 'text-xs font-mono text-muted-foreground',
                cell: (layer) => (
                  <>
                    {layer.id}
                  </>
                ) },
              { id: 'received', header: 'Received', align: 'right', className: 'text-sm text-muted-foreground whitespace-nowrap',
                cell: (layer) => (
                  <>
                    {formatDate(layer.receivedAt)}
                  </>
                ) },
              { id: 'unit-cost', header: 'Unit Cost', align: 'right', className: 'text-sm tabular-nums',
                cell: (layer) => (
                  <>
                    {currency(layer.unitCost)}
                  </>
                ) },
              { id: 'qty', header: 'Qty', align: 'right', className: 'text-sm tabular-nums',
                cell: (layer) => (
                  <>
                    {layer.quantity}
                  </>
                ) },
              { id: 'remaining', header: 'Remaining', align: 'right', className: 'text-sm tabular-nums',
                cell: (layer) => (
                  <>
                    {layer.remainingQuantity}
                  </>
                ) },
              { id: 'value', header: 'Value', align: 'right', className: 'text-sm tabular-nums',
                cell: (layer) => (
                  <>
                    {currency(layer.unitCost * layer.remainingQuantity)}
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
