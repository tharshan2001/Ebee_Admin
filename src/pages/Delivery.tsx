import { Truck, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

const columns = [
  { id: 'ready', title: 'Ready for Delivery', color: '[#00d992]' },
  { id: 'en_route', title: 'En Route', color: '[#818cf8]' },
  { id: 'delivered', title: 'Delivered', color: '[#008b00]' },
  { id: 'failed', title: 'Failed', color: '[#fb565b]' },
]

const deliveries = [
  { id: '1', orderId: 'ORD-1041', customer: 'Maria Garcia', address: '456 Oak Ave', product: 'Refrigerator XL200', driver: 'Dave M.', status: 'en_route' },
  { id: '2', orderId: 'ORD-1042', customer: 'James Wilson', address: '123 Main St', product: 'Washing Machine WM500', driver: 'Dave M.', status: 'delivered' },
  { id: '3', orderId: 'ORD-1043', customer: 'Anna Ruiz', address: '987 Cedar Ln', product: 'Dishwasher DW300', driver: 'Steve K.', status: 'ready' },
  { id: '4', orderId: 'ORD-1044', customer: 'Peter Jones', address: '147 Birch Rd', product: 'Microwave MW100', driver: 'Steve K.', status: 'ready' },
  { id: '5', orderId: 'ORD-1045', customer: 'Lisa Chen', address: '258 Spruce St', product: 'Oven OV400', driver: 'Dave M.', status: 'failed' },
]

export default function Delivery() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-4 bg-background">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Delivery Dispatch</h2>
            <p className="text-sm text-muted-foreground">
              Kanban board for assigning and tracking deliveries
            </p>
          </div>
          <Button variant="outline" className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            Assign Driver
          </Button>
        </div>

        {/* Live Map Placeholder */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-foreground">Live Driver Map</h3>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                3 Drivers On Duty
              </span>
            </div>
            <div className="mt-3 flex h-32 items-center justify-center rounded-lg border border-border bg-muted">
              <div className="text-center">
                <MapPin className="mx-auto h-8 w-8 text-primary" />
                <p className="mt-1 text-xs text-muted-foreground">
                  Live GPS map view will render here
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 h-full">
          {columns.map((column) => {
            const columnDeliveries = deliveries.filter(d => d.status === column.id)
            return (
              <Card key={column.id} className="flex flex-col">
                <CardContent className="p-4 flex flex-col min-h-0">
                  <div className="flex items-center justify-between shrink-0">
                    <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
                      <span className={cn(
                        "h-2 w-2 rounded-full",
                        column.color === '[#00d992]' && "bg-emerald-500",
                        column.color === '[#818cf8]' && "bg-blue-400",
                        column.color === '[#008b00]' && "bg-emerald-500",
                        column.color === '[#fb565b]' && "bg-destructive"
                      )}></span>
                      {column.title}
                    </h4>
                    <Badge variant="secondary">{columnDeliveries.length}</Badge>
                  </div>
                  <div className="mt-3 flex-1 space-y-2 overflow-y-auto min-h-0">
                    {columnDeliveries.map((delivery) => (
                      <div key={delivery.id} className="rounded-lg border border-border p-3 hover:border-primary cursor-pointer transition-colors bg-card">
                        <div className="flex items-center justify-between">
                          <span className="text-xs tabular-nums text-muted-foreground">{delivery.orderId}</span>
                          <span className="text-xs text-muted-foreground">{delivery.driver}</span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-foreground">{delivery.customer}</p>
                        <p className="text-xs text-muted-foreground">{delivery.product}</p>
                        <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {delivery.address}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
