import {
  ShoppingCart,
  Users,
  DollarSign,
  Truck,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react'
import { cn } from '../lib/utils'

// Mock data for KPIs
const kpis = [
  { name: 'Orders Today', value: '47', change: '+12%', trend: 'up', icon: ShoppingCart },
  { name: 'Active Agents', value: '128', change: '+5%', trend: 'up', icon: Users },
  { name: 'Commission Locked', value: '$12,450', change: '+$2,100', trend: 'up', icon: DollarSign },
  { name: 'Deliveries Today', value: '34', change: '-3%', trend: 'down', icon: Truck },
]

export default function Dashboard() {
  return (
    <div>
      {/* Page header */}
      <div className="md:flex md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-heading text-[#1a1a1a]">
            Dashboard
          </h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Welcome back, Admin. Here's what's happening today.
          </p>
        </div>
        <div className="mt-4 flex md:ml-4 md:mt-0">
          <button className="btn-secondary">
            Export Report
          </button>
        </div>
      </div>

      {/* KPICards */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.name} className="card-elevated">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-[400] text-[#6b7280]">{kpi.name}</p>
                <p className="mt-2 text-3xl font-[300] tracking-[-0.96px] text-[#1a1a1a] tabular-nums">
                  {kpi.value}
                </p>
              </div>
              <div className="rounded-[6px] bg-[#f9fafb] p-3 border border-[#e5e7eb]">
                <kpi.icon className="h-6 w-6 text-[#3b82f6]" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm">
              {kpi.trend === 'up' ? (
                <ArrowUpRight className="h-4 w-4 text-[#10b981]" />
              ) : (
                <ArrowDownRight className="h-4 w-4 text-[#ef4444]" />
              )}
              <span className={cn(
                "ml-1 font-[400] tabular-nums",
                kpi.trend === 'up' ? "text-[#10b981]" : "text-[#ef4444]"
              )}>
                {kpi.change}
              </span>
              <span className="ml-2 text-[#6b7280] font-[400]">vs last week</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Sales Chart */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Sales Overview</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            30-day performance comparison
          </p>
          <div className="mt-6 h-64 flex items-center justify-center border border-dashed border-[#e5e7eb] rounded-[8px]">
            <div className="text-center">
              <TrendingUp className="mx-auto h-12 w-12 text-[#3b82f6]" />
              <p className="mt-2 text-sm font-[400] text-[#6b7280]">
                Chart visualization will render here
              </p>
            </div>
          </div>
        </div>

        {/* Agent Leaderboard Preview */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Top Agents</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            Current month performance
          </p>
          <div className="mt-6 space-y-4">
            {[
              { rank: 1, name: 'Sarah K.', commissions: 'LKR 3,450', orders: 28 },
              { rank: 2, name: 'Mike R.', commissions: 'LKR 2,890', orders: 24 },
              { rank: 3, name: 'Lisa M.', commissions: 'LKR 2,340', orders: 19 },
              { rank: 4, name: 'John D.', commissions: 'LKR 1,980', orders: 16 },
              { rank: 5, name: 'Amy S.', commissions: 'LKR 1,650', orders: 14 },
            ].map((agent) => (
              <div key={agent.rank} className="flex items-center justify-between border-b border-[#e5e7eb] pb-4 last:border-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-sm font-[400]",
                    agent.rank === 1 ? "bg-[#3b82f6] text-white" :
                    agent.rank === 2 ? "bg-[#60a5fa] text-white" :
                    agent.rank === 3 ? "bg-[#f9fafb] text-[#1a1a1a] border border-[#e5e7eb]" :
                    "bg-[#f9fafb] text-[#6b7280] border border-[#e5e7eb]"
                  )}>
                    {agent.rank}
                  </span>
                  <div>
                    <p className="text-sm font-[400] text-[#1a1a1a]">{agent.name}</p>
                    <p className="text-xs font-[400] text-[#6b7280]">{agent.orders} orders</p>
                  </div>
                </div>
                <p className="text-sm font-[400] tabular-nums text-[#1a1a1a]">{agent.commissions}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="mt-8 card-elevated">
        <h3 className="text-subheading text-[#1a1a1a]">Recent Orders</h3>
        <div className="mt-6 flow-root">
          <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
            <table className="min-w-full divide-y divide-[#e5e7eb]">
              <thead>
                <tr>
                  <th className="py-3.5 pl-4 pr-3 text-left text-sm font-[400] text-[#6b7280] sm:pl-6 lg:pl-8">
                    Order ID
                  </th>
                  <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                    Customer
                  </th>
                  <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                    Agent
                  </th>
                  <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                    Amount
                  </th>
                  <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {[
                  { id: 'ORD-1042', customer: 'James Wilson', agent: 'Sarah K.', amount: 'LKR 875.00', status: 'delivered' },
                  { id: 'ORD-1041', customer: 'Maria Garcia', agent: 'Mike R.', amount: 'LKR 1,240.00', status: 'out_for_delivery' },
                  { id: 'ORD-1040', customer: 'David Lee', agent: 'Lisa M.', amount: 'LKR 650.00', status: 'processing' },
                  { id: 'ORD-1039', customer: 'Sarah Ahmed', agent: 'John D.', amount: 'LKR 2,100.00', status: 'delivered' },
                  { id: 'ORD-1038', customer: 'Tom Brown', agent: 'Amy S.', amount: 'LKR 430.00', status: 'locked' },
                ].map((order) => (
                  <tr key={order.id} className="hover:bg-[#f9fafb]">
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-[400] tabular-nums text-[#1a1a1a] sm:pl-6 lg:pl-8">
                      {order.id}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <div>
                        <p className="text-sm font-[400] text-[#1a1a1a]">{order.customer}</p>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                      {order.agent}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] tabular-nums text-[#1a1a1a]">
                      {order.amount}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
    'locked': { class: 'badge-warning', label: 'Commission Locked' },
  }

  const badge = badges[status] || { class: 'badge-neutral', label: status }

  return (
    <span className={cn(
      "inline-flex items-center rounded-[9999px] px-2 py-1 text-xs font-[400]",
      badge.class
    )}>
      {badge.label}
    </span>
  )
}
