import { Download, Send } from 'lucide-react'
import { cn } from '../lib/utils'

const commissions = [
  { id: '1', agentName: 'Sarah K.', orderId: 'ORD-1042', amount: 87.50, status: 'locked', lockedUntil: '2026-05-16' },
  { id: '2', agentName: 'Mike R.', orderId: 'ORD-1041', amount: 124.00, status: 'pending', lockedUntil: null },
  { id: '3', agentName: 'Lisa M.', orderId: 'ORD-1040', amount: 65.00, status: 'pending', lockedUntil: null },
  { id: '4', agentName: 'Sarah K.', orderId: 'ORD-1039', amount: 210.00, status: 'payable', lockedUntil: null },
  { id: '5', agentName: 'John D.', orderId: 'ORD-1036', amount: 130.00, status: 'paid', lockedUntil: null },
  { id: '6', agentName: 'Amy S.', orderId: 'ORD-1038', amount: 43.00, status: 'reversed', lockedUntil: null },
]

export default function Commissions() {
  const totalLocked = commissions.filter(c => c.status === 'locked').reduce((sum, c) => sum + c.amount, 0)
  const totalPayable = commissions.filter(c => c.status === 'payable').reduce((sum, c) => sum + c.amount, 0)

  return (
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Commission Engine</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Track commission lifecycle: Pending → Locked → Payable → Paid
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button className="btn-primary flex items-center gap-2">
            <Send className="h-4 w-4" />
            Run Payout Batch
          </button>
          <button className="btn-secondary flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="card-elevated">
          <p className="text-sm font-[400] text-[#6b7280]">Total Locked</p>
          <p className="mt-2 text-3xl font-[300] tracking-[-0.96px] text-[#b45309] tabular-nums">
            LKR {totalLocked.toLocaleString(undefined, {minimumFractionDigits: 2})}
          </p>
          <p className="mt-1 text-xs font-[400] text-[#6b7280]">10-day hold period</p>
        </div>
        <div className="card-elevated">
          <p className="text-sm font-[400] text-[#6b7280]">Available for Payout</p>
          <p className="mt-2 text-3xl font-[300] tracking-[-0.96px] text-[#10b981] tabular-nums">
            LKR {totalPayable.toLocaleString(undefined, {minimumFractionDigits: 2})}
          </p>
          <p className="mt-1 text-xs font-[400] text-[#6b7280]">Ready to process</p>
        </div>
        <div className="card-elevated">
          <p className="text-sm font-[400] text-[#6b7280]">Total Liability</p>
          <p className="mt-2 text-3xl font-[300] tracking-[-0.96px] text-[#1a1a1a] tabular-nums">
            LKR {(totalLocked + totalPayable).toLocaleString(undefined, {minimumFractionDigits: 2})}
          </p>
          <p className="mt-1 text-xs font-[400] text-[#6b7280]">Cash flow exposure</p>
        </div>
      </div>

      {/* Commissions Table */}
      <div className="mt-6 card-elevated">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <table className="min-w-full divide-y divide-[#e5e7eb]">
            <thead>
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-sm font-[400] text-[#6b7280] sm:pl-6 lg:pl-8">Agent</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Order ID</th>
                <th className="px-3 py-3.5 text-right text-sm font-[400] text-[#6b7280]">Amount</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Status</th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">Locked Until</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {commissions.map((commission) => (
                <tr key={commission.id} className="hover:bg-[#f9fafb]">
                  <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-[400] text-[#1a1a1a] sm:pl-6 lg:pl-8">
                    {commission.agentName}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] tabular-nums text-[#6b7280]">
                    {commission.orderId}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-[400] tabular-nums text-[#1a1a1a]">
                    LKR {commission.amount.toFixed(2)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <CommissionStatusBadge status={commission.status} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                    {commission.lockedUntil || '—'}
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

function CommissionStatusBadge({ status }: { status: string }) {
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
