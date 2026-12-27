import { isoDay } from '@/lib/date'
import { DownloadIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { exportTableToPDF, type ExportColumn } from '@/lib/pdf-export'
import { fmt, fmtPct } from './dashboard-utils'
import type { DriverPerformance, TopSeller, ProductByCategory, LowStockItem } from '@/services/reportService'

interface DashboardDataSectionsProps {
  driverPerformance: DriverPerformance[]
  topSellers: TopSeller[]
  productsByCategory: ProductByCategory[]
  lowStockItems: LowStockItem[]
  period: string
}

function handleExport<T>(data: T[], columns: ExportColumn[], title: string, filename: string) {
  if (!data.length) return
  const dateStr = isoDay()
  exportTableToPDF(data, columns, title, `${filename}-${dateStr}.pdf`)
}

const DRIVER_COLUMNS: ExportColumn[] = [
  { header: 'Driver', dataKey: 'driverName' },
  { header: 'Assigned', dataKey: 'deliveriesAssigned' },
  { header: 'Completed', dataKey: 'deliveriesCompleted' },
  { header: 'Failed', dataKey: 'deliveriesFailed' },
  { header: 'Success Rate', dataKey: 'successRate', formatter: (v: unknown) => `${(v as number).toFixed(1)}%` },
]

const SELLER_COLUMNS: ExportColumn[] = [
  { header: 'Rank', dataKey: 'rank' },
  { header: 'Product', dataKey: 'productName' },
  { header: 'Code', dataKey: 'itemCode' },
  { header: 'Category', dataKey: 'category' },
  { header: 'Qty Sold', dataKey: 'quantitySold' },
  { header: 'Revenue', dataKey: 'revenue', formatter: (v: unknown) => `LKR ${fmt(v as number)}` },
]

const CATEGORY_COLUMNS: ExportColumn[] = [
  { header: 'Category', dataKey: 'category' },
  { header: 'Products', dataKey: 'productCount' },
  { header: 'Qty Sold', dataKey: 'quantitySold' },
  { header: 'Revenue', dataKey: 'revenue', formatter: (v: unknown) => `LKR ${fmt(v as number)}` },
]

const LOW_STOCK_COLUMNS: ExportColumn[] = [
  { header: 'Product', dataKey: 'productName' },
  { header: 'Code', dataKey: 'itemCode' },
  { header: 'Current Stock', dataKey: 'currentStock' },
  { header: 'Reorder Level', dataKey: 'reorderLevel' },
  { header: 'Shortfall', dataKey: 'shortfall' },
]

export default function DashboardDataSections({ driverPerformance, topSellers, productsByCategory, lowStockItems, period }: DashboardDataSectionsProps) {
  return (
    <>
      {driverPerformance.length > 0 && (
        <Card className="relative group">
          <button
            onClick={() => handleExport(driverPerformance, DRIVER_COLUMNS, 'Driver Performance', `report-driver-performance-${period}`)}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="Export PDF"
            aria-label="Export Driver Performance as PDF"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </button>
          <CardHeader><CardTitle>Driver Performance</CardTitle></CardHeader>
          <CardContent className="p-0">
            <DataTable
            rows={driverPerformance}
            getRowKey={(d) => d.driverId}
            frame={false}
            columns={[
              { id: 'driver', header: 'Driver', className: 'text-xs font-medium',
                cell: (d) => (
                  <>
                    {d.driverName}
                  </>
                ) },
              { id: 'assigned', header: 'Assigned', align: 'right', className: 'text-xs tabular-nums',
                cell: (d) => (
                  <>
                    {d.deliveriesAssigned}
                  </>
                ) },
              { id: 'completed', header: 'Completed', align: 'right', className: 'text-xs tabular-nums text-emerald-700',
                cell: (d) => (
                  <>
                    {d.deliveriesCompleted}
                  </>
                ) },
              { id: 'failed', header: 'Failed', align: 'right', className: 'text-xs tabular-nums text-destructive',
                cell: (d) => (
                  <>
                    {d.deliveriesFailed}
                  </>
                ) },
              { id: 'rate', header: 'Rate', align: 'right', className: 'text-xs tabular-nums',
                cell: (d) => (
                  <>
                    {fmtPct(d.successRate)}
                  </>
                ) },
            ]}
          />
          </CardContent>
        </Card>
      )}

      {topSellers.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="relative group">
            <button
              onClick={() => handleExport(topSellers, SELLER_COLUMNS, 'Top Selling Products', `report-top-sellers-${period}`)}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
              title="Export PDF"
              aria-label="Export Top Sellers as PDF"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
            </button>
            <CardHeader><CardTitle>Top Sellers</CardTitle></CardHeader>
            <CardContent className="p-0">
              <DataTable
            rows={topSellers}
            getRowKey={(p) => p.productId}
            frame={false}
            columns={[
              { id: 'c0', header: '#', className: 'text-xs text-muted-foreground',
                cell: (p) => (
                  <>
                    {p.rank}
                  </>
                ) },
              { id: 'product', header: 'Product', className: 'text-xs font-medium truncate max-w-[180px]',
                cell: (p) => (
                  <>
                    {p.productName}
                  </>
                ) },
              { id: 'sold', header: 'Sold', align: 'right', className: 'text-xs tabular-nums',
                cell: (p) => (
                  <>
                    {p.quantitySold}
                  </>
                ) },
              { id: 'revenue', header: 'Revenue', align: 'right', className: 'text-xs tabular-nums',
                cell: (p) => (
                  <>
                    LKR {fmt(p.revenue)}
                  </>
                ) },
            ]}
          />
            </CardContent>
          </Card>

          <Card className="relative group">
            <button
              onClick={() => handleExport(productsByCategory, CATEGORY_COLUMNS, 'Products by Category', `report-products-by-category-${period}`)}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
              title="Export PDF"
              aria-label="Export Products by Category as PDF"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
            </button>
            <CardHeader><CardTitle>Products by Category</CardTitle></CardHeader>
            <CardContent className="p-0 [&_td]:px-3 [&_th]:px-3">
              <DataTable
            rows={productsByCategory}
            getRowKey={(c) => c.category}
            frame={false}
            columns={[
              { id: 'category', header: 'Category', className: 'text-xs font-medium',
                cell: (c) => (
                  <>
                    {c.category}
                  </>
                ) },
              { id: 'products', header: 'Products', align: 'right', className: 'text-xs tabular-nums',
                cell: (c) => (
                  <>
                    {c.productCount}
                  </>
                ) },
              { id: 'sold', header: 'Sold', align: 'right', className: 'text-xs tabular-nums',
                cell: (c) => (
                  <>
                    {c.quantitySold}
                  </>
                ) },
              { id: 'revenue', header: 'Revenue', align: 'right', className: 'text-xs tabular-nums',
                cell: (c) => (
                  <>
                    LKR {fmt(c.revenue)}
                  </>
                ) },
            ]}
          />
            </CardContent>
          </Card>
        </div>
      )}

      {lowStockItems.length > 0 && (
        <Card className="relative group">
          <button
            onClick={() => handleExport(lowStockItems, LOW_STOCK_COLUMNS, 'Low Stock Items', `report-low-stock-${period}`)}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="Export PDF"
            aria-label="Export Low Stock Items as PDF"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </button>
          <CardHeader><CardTitle>Low Stock Items</CardTitle></CardHeader>
          <CardContent className="p-0">
            <DataTable
            rows={lowStockItems}
            getRowKey={(item) => item.productId}
            frame={false}
            columns={[
              { id: 'product', header: 'Product', className: 'text-xs font-medium',
                cell: (item) => (
                  <>
                    {item.productName}
                  </>
                ) },
              { id: 'code', header: 'Code', className: 'text-xs text-muted-foreground',
                cell: (item) => (
                  <>
                    {item.itemCode}
                  </>
                ) },
              { id: 'stock', header: 'Stock', align: 'right', className: 'text-xs tabular-nums text-destructive',
                cell: (item) => (
                  <>
                    {item.currentStock}
                  </>
                ) },
              { id: 'reorder', header: 'Reorder', align: 'right', className: 'text-xs tabular-nums',
                cell: (item) => (
                  <>
                    {item.reorderLevel}
                  </>
                ) },
              { id: 'shortfall', header: 'Shortfall', align: 'right', className: 'text-xs tabular-nums font-medium text-yellow-500',
                cell: (item) => (
                  <>
                    {item.shortfall}
                  </>
                ) },
            ]}
          />
          </CardContent>
        </Card>
      )}
    </>
  )
}
