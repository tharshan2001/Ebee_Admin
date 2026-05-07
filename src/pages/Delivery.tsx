import { Truck, MapPin } from 'lucide-react'
import { cn } from '../lib/utils'

// Kanban board columns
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
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Delivery Dispatch</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Kanban board for assigning and tracking deliveries
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button className="btn-secondary flex items-center gap-2">
            <Truck className="h-4 w-4" />
            Assign Driver
          </button>
        </div>
      </div>

      {/* Live Map Placeholder */}
      <div className="mt-6 card-elevated">
        <div className="flex items-center justify-between">
          <h3 className="text-subheading text-[#1a1a1a]">Live Driver Map</h3>
          <span className="flex items-center gap-2 text-sm font-[400] text-[#6b7280]">
            <span className="h-2 w-2 rounded-full bg-[#10b981]"></span>
            3 Drivers On Duty
          </span>
        </div>
        <div className="mt-4 h-64 rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] flex items-center justify-center">
          <div className="text-center">
            <MapPin className="mx-auto h-12 w-12 text-[#3b82f6]" />
            <p className="mt-2 text-sm font-[400] text-[#6b7280]">
              Live GPS map view will render here
            </p>
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {columns.map((column) => {
          const columnDeliveries = deliveries.filter(d => d.status === column.id)
          return (
            <div key={column.id} className="card">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-[400] text-[#1a1a1a] flex items-center gap-2">
                  <span className={cn(
                    "h-2 w-2 rounded-full",
                    column.color === '[#00d992]' && "bg-[#10b981]",
                    column.color === '[#818cf8]' && "bg-[#60a5fa]",
                    column.color === '[#008b00]' && "bg-[#10b981]",
                    column.color === '[#fb565b]' && "bg-[#ef4444]"
                  )}></span>
                  {column.title}
                </h4>
                <span className="rounded-[9999px] bg-[#f9fafb] px-2 py-0.5 text-xs font-[400] text-[#6b7280] border border-[#e5e7eb]">
                  {columnDeliveries.length}
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {columnDeliveries.map((delivery) => (
                  <div key={delivery.id} className="rounded-[8px] border border-[#e5e7eb] p-3 hover:border-[#3b82f6] cursor-pointer transition-colors bg-white">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-[400] tabular-nums text-[#6b7280]">{delivery.orderId}</span>
                      <span className="text-xs font-[400] text-[#6b7280]">{delivery.driver}</span>
                    </div>
                    <p className="mt-2 text-sm font-[400] text-[#1a1a1a]">{delivery.customer}</p>
                    <p className="text-xs font-[400] text-[#6b7280]">{delivery.product}</p>
                    <p className="mt-1 text-xs font-[400] text-[#6b7280] flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {delivery.address}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
