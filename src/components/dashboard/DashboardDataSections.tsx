import { DownloadIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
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
  const dateStr = new Date().toISOString().split('T')[0]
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Driver</TableHead>
                  <TableHead className="text-right">Assigned</TableHead>
                  <TableHead className="text-right">Completed</TableHead>
                  <TableHead className="text-right">Failed</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {driverPerformance.map((d) => (
                  <TableRow key={d.driverId}>
                    <TableCell className="text-xs font-medium">{d.driverName}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">{d.deliveriesAssigned}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums text-emerald-600">{d.deliveriesCompleted}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums text-destructive">{d.deliveriesFailed}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">{fmtPct(d.successRate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {topSellers.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topSellers.map((p) => (
                    <TableRow key={p.productId}>
                      <TableCell className="text-xs text-muted-foreground">{p.rank}</TableCell>
                      <TableCell className="text-xs font-medium truncate max-w-[180px]">{p.productName}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{p.quantitySold}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">LKR {fmt(p.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead className="text-right">Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productsByCategory.map((c) => (
                    <TableRow key={c.category}>
                      <TableCell className="text-xs font-medium">{c.category}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{c.productCount}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{c.quantitySold}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Reorder</TableHead>
                  <TableHead className="text-right">Shortfall</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockItems.map((item) => (
                  <TableRow key={item.productId}>
                    <TableCell className="text-xs font-medium">{item.productName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.itemCode}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums text-destructive">{item.currentStock}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">{item.reorderLevel}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums font-medium text-yellow-500">{item.shortfall}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
