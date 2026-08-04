import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Package, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
          <button onClick={() => navigate(`/products/${id}`)} className="flex items-center justify-center size-7 rounded-md border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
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
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Layer ID</TableHead>
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground text-right">Received</TableHead>
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground text-right">Unit Cost</TableHead>
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground text-right">Qty</TableHead>
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground text-right">Remaining</TableHead>
                  <TableHead className="px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground text-right">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-0">
                {layersLoading ? (
                  [1, 2, 3, 4, 5].map((i) => (
                    <TableRow key={i}>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-16 ml-auto" /></TableCell>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-12 ml-auto" /></TableCell>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-12 ml-auto" /></TableCell>
                      <TableCell className="px-5 py-3"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : layers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">
                      <Package size={24} className="mx-auto text-muted-foreground/20 mb-2" />
                      No cost layers found
                    </TableCell>
                  </TableRow>
                ) : (
                  layers.map((layer) => (
                    <TableRow key={layer.id} className="border-b border-hairline-soft hover:bg-gray-50">
                      <TableCell className="px-5 py-3 text-xs font-mono text-muted-foreground">{layer.id}</TableCell>
                      <TableCell className="px-5 py-3 text-sm text-muted-foreground text-right whitespace-nowrap">{formatDate(layer.receivedAt)}</TableCell>
                      <TableCell className="px-5 py-3 text-sm tabular-nums text-right">{currency(layer.unitCost)}</TableCell>
                      <TableCell className="px-5 py-3 text-sm tabular-nums text-right">{layer.quantity}</TableCell>
                      <TableCell className="px-5 py-3 text-sm tabular-nums text-right">{layer.remainingQuantity}</TableCell>
                      <TableCell className="px-5 py-3 text-sm tabular-nums text-right">{currency(layer.unitCost * layer.remainingQuantity)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>
  )
}
