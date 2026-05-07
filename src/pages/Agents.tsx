import { Plus, Search, Filter } from 'lucide-react'
import { cn } from '../lib/utils'

// Mock data
const agents = [
  { id: '1', name: 'Sarah K.', code: 'SARAH5', tier: 'performance', commissionRate: 7, status: 'active', totalOrders: 28, totalCommission: 3450, lockedCommission: 890, paidCommission: 2560, avgOrderValue: 310 },
  { id: '2', name: 'Mike R.', code: 'MIKE4', tier: 'default', commissionRate: 5, status: 'active', totalOrders: 24, totalCommission: 2890, lockedCommission: 650, paidCommission: 2240, avgOrderValue: 280 },
  { id: '3', name: 'Lisa M.', code: 'LISA7', tier: 'performance', commissionRate: 7, status: 'active', totalOrders: 19, totalCommission: 2340, lockedCommission: 420, paidCommission: 1920, avgOrderValue: 295 },
  { id: '4', name: 'John D.', code: 'JOHN2', tier: 'default', commissionRate: 5, status: 'active', totalOrders: 16, totalCommission: 1980, lockedCommission: 380, paidCommission: 1600, avgOrderValue: 275 },
  { id: '5', name: 'Amy S.', code: 'AMY3', tier: 'default', commissionRate: 5, status: 'suspended', totalOrders: 14, totalCommission: 1650, lockedCommission: 0, paidCommission: 1650, avgOrderValue: 250 },
]

export default function Agents() {
  return (
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Agent Management</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Manage affiliate agents, commission tiers, and performance
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button className="btn-secondary flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Agent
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
              placeholder="Search agents..."
              className="input w-full pl-10"
            />
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Agents Table */}
      <div className="mt-6 card-elevated">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <table className="min-w-full divide-y divide-[#e5e7eb]">
            <thead>
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-sm font-[400] text-[#6b7280] sm:pl-6 lg:pl-8">
                  Agent
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Code
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Tier
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Orders
                </th>
                <th className="px-3 py-3.5 text-right text-sm font-[400] text-[#6b7280]">
                  Total Commission
                </th>
                <th className="px-3 py-3.5 text-right text-sm font-[400] text-[#6b7280]">
                  Locked
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {agents.map((agent) => (
                <tr key={agent.id} className="hover:bg-[#f9fafb]">
                  <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm sm:pl-6 lg:pl-8">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3b82f6] text-xs font-[400] text-white">
                        {agent.name[0]}
                      </span>
                      <div>
                        <p className="font-[400] text-[#1a1a1a]">{agent.name}</p>
                        <p className="text-xs font-[400] text-[#6b7280]">{agent.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280] tabular-nums">
                    {agent.code}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <span className={cn(
                      "inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400]",
                      agent.tier === 'performance' ? "badge-info" : "badge-neutral"
                    )}>
                      {agent.tier === 'performance' ? `Performance (${agent.commissionRate}%)` : `Default (${agent.commissionRate}%)`}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] tabular-nums text-[#1a1a1a]">
                    {agent.totalOrders}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-[400] tabular-nums text-[#1a1a1a]">
                    LKR {agent.totalCommission.toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-[400] tabular-nums text-[#b45309]">
                    LKR {agent.lockedCommission.toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <span className={cn(
                      "inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400]",
                      agent.status === 'active' ? "badge-success" : "badge-danger"
                    )}>
                      {agent.status}
                    </span>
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
