import { useState, useEffect } from 'react'
import { Plus, Search, Filter } from 'lucide-react'
import { cn } from '../lib/utils'
import { orderService } from '../services'

export default function Orders() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchOrders()
  }, [])

  const fetchOrders = async () => {
    try {
      setLoading(true)
      const data = await orderService.getAllOrders()
      setOrders(data)
    } catch (err) {
      setError('Failed to load orders')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="p-8 text-center">Loading orders...</div>
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>

  return (
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Orders & Attribution</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Track orders, manage attribution, and view commission status
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button className="btn-secondary flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Manual Entry
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              placeholder="Search orders..."
              className="input w-full pl-10"
            />
          </div>
          <div className="flex gap-2">
            <select className="input pr-8 text-[#6b7280]">
              <option>All Statuses</option>
              <option>Processing</option>
              <option>Out for Delivery</option>
              <option>Delivered</option>
              <option>Returned</option>
            </select>
            <button className="btn-secondary flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="mt-6 card-elevated">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <table className="min-w-full divide-y divide-[#e5e7eb]">
            <thead>
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-sm font-[400] text-[#6b7280] sm:pl-6 lg:pl-8">Order ID</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Customer</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Agent</th>
                <th className="px-3 py-3.5 text-right text-sm font-[400] text-[#6b7280]">Amount</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Delivery Status</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-[#f9fafb]">
                  <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-[400] tabular-nums text-[#1a1a1a] sm:pl-6 lg:pl-8">
                    {order.orderNumber || order.id}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <div>
                      <p className="text-sm font-[400] text-[#1a1a1a]">{order.customerName}</p>
                      <p className="text-xs font-[400] text-[#6b7280]">{order.customerAddress}</p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                    {order.agentName || order.agentCodeUsed}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-[400] tabular-nums text-[#1a1a1a]">
                    LKR {order.totalValue?.toLocaleString() || '0'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <CommissionBadge status={order.commissionStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const badges: Record<string, {class: string, label: string}> = {
    'processing': { class: 'bg-[rgba(47,214,161,0.2)] text-[#2fd6a1] border border-[rgba(47,214,161,0.4)]', label: 'Processing' },
    'out_for_delivery': { class: 'bg-[rgba(129,140,248,0.2)] text-[#818cf8] border border-[rgba(129,140,248,0.4)]', label: 'Out for Delivery' },
    'delivered': { class: 'badge-success', label: 'Delivered' },
    'returned': { class: 'badge-danger', label: 'Returned' },
  }
  const badge = badges[status] || { class: 'badge-neutral', label: status }
  return (
    <span className={cn("inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400]", badge.class)}>
      {badge.label}
    </span>
  )
}

function CommissionBadge({ status }: { status: string }) {
  const badges: Record<string, {class: string, label: string}> = {
    'pending': { class: 'bg-[rgba(47,214,161,0.2)] text-[#2fd6a1] border border-[rgba(47,214,161,0.4)]', label: 'Pending' },
    'locked': { class: 'badge-warning', label: 'Locked' },
    'payable': { class: 'badge-success', label: 'Payable' },
    'paid': { class: 'badge-success', label: 'Paid' },
    'reversed': { class: 'badge-danger', label: 'Reversed' },
  }
  const badge = badges[status] || { class: 'badge-neutral', label: status }
  return (
    <span className={cn("inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400]", badge.class)}>
      {badge.label}
    </span>
  )
}
