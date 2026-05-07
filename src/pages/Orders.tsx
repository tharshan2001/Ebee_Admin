import { Plus, Search, Filter } from 'lucide-react'
import { cn } from '../lib/utils'

const orders = [
  { id: 'ORD-1042', customer: 'James Wilson', address: '123 Main St', agent: 'Sarah K.', amount: 875.00, status: 'delivered', commissionStatus: 'locked', date: '2026-05-06' },
  { id: 'ORD-1041', customer: 'Maria Garcia', address: '456 Oak Ave', agent: 'Mike R.', amount: 1240.00, status: 'out_for_delivery', commissionStatus: 'pending', date: '2026-05-06' },
  { id: 'ORD-1040', customer: 'David Lee', address: '789 Pine Rd', agent: 'Lisa M.', amount: 650.00, status: 'processing', commissionStatus: 'pending', date: '2026-05-05' },
  { id: 'ORD-1039', customer: 'Sarah Ahmed', address: '321 Elm St', agent: 'John D.', amount: 2100.00, status: 'delivered', commissionStatus: 'payable', date: '2026-05-05' },
  { id: 'ORD-1038', customer: 'Tom Brown', address: '654 Maple Dr', agent: 'Amy S.', amount: 430.00, status: 'returned', commissionStatus: 'reversed', date: '2026-05-04' },
]

export default function Orders() {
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
                    {order.id}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <div>
                      <p className="text-sm font-[400] text-[#1a1a1a]">{order.customer}</p>
                      <p className="text-xs font-[400] text-[#6b7280]">{order.address}</p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                    {order.agent}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-[400] tabular-nums text-[#1a1a1a]">
                    LKR {order.amount.toFixed(2)}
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
