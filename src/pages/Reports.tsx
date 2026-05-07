import { BarChart3, Download } from 'lucide-react'
import { cn } from '../lib/utils'

export default function Reports() {
  return (
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Reports & Analytics</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Commission liability, delivery performance, and agent reports
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button className="btn-secondary flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export All
          </button>
        </div>
      </div>

      {/* Report Cards */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Agent Performance Report */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Agent Performance Report</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            Exportable spreadsheet with sales, commissions, and lock status
          </p>
          <div className="mt-6 space-y-4">
            {[
              { name: 'Sarah K.', sales: 'LKR 24,500', commissions: 'LKR 1,715', locked: 'LKR 890', paid: 'LKR 825', avg: 'LKR 875' },
              { name: 'Mike R.', sales: 'LKR 19,800', commissions: 'LKR 1,386', locked: 'LKR 650', paid: 'LKR 736', avg: 'LKR 825' },
              { name: 'Lisa M.', sales: 'LKR 15,200', commissions: 'LKR 1,064', locked: 'LKR 420', paid: 'LKR 644', avg: 'LKR 800' },
            ].map((agent) => (
              <div key={agent.name} className="flex items-center justify-between border-b border-[#e5e7eb] pb-4 last:border-0">
                <p className="text-sm font-[400] text-[#1a1a1a] w-24">{agent.name}</p>
                <div className="flex gap-6 text-xs font-[400] tabular-nums text-[#6b7280]">
                  <span className="w-20 text-right">{agent.sales}</span>
                  <span className="w-20 text-right">{agent.commissions}</span>
                  <span className="w-16 text-right text-[#b45309]">{agent.locked}</span>
                  <span className="w-16 text-right text-[#10b981]">{agent.paid}</span>
                </div>
              </div>
            ))}
          </div>
          <button className="mt-6 btn-secondary w-full">Download Full Report</button>
        </div>

        {/* Commission Liability Report */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Commission Liability Report</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            Real-time financial exposure for cash flow forecasting
          </p>
          <div className="mt-6 space-y-4">
            {[
              { status: 'Locked (10-day hold)', amount: 'LKR 12,450', count: 47, color: '[#b45309]' },
              { status: 'Payable (ready)', amount: 'LKR 8,230', count: 31, color: '[#10b981]' },
              { status: 'Paid this month', amount: 'LKR 23,410', count: 89, color: '[#3b82f6]' },
              { status: 'Reversed (returns)', amount: 'LKR 1,650', count: 8, color: '[#ef4444]' },
            ].map((item) => (
              <div key={item.status} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "h-3 w-3 rounded-full",
                    item.color === '[#b45309]' && "bg-[#b45309]",
                    item.color === '[#10b981]' && "bg-[#10b981]",
                    item.color === '[#3b82f6]' && "bg-[#3b82f6]",
                    item.color === '[#ef4444]' && "bg-[#ef4444]"
                  )}></span>
                  <span className="text-sm font-[400] text-[#1a1a1a]">{item.status}</span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-[400] tabular-nums text-[#1a1a1a]">{item.amount}</p>
                  <p className="text-xs font-[400] text-[#6b7280]">{item.count} commissions</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-[8px] bg-[#f9fafb] p-4 border border-[#e5e7eb]">
            <p className="text-sm font-[400] text-[#1a1a1a]">
              Total Liability: <span className="tabular-nums">LKR 20,680</span>
            </p>
            <p className="mt-1 text-xs font-[400] text-[#6b7280]">
              Sum of Locked + Payable commissions (excludes paid/reversed)
            </p>
          </div>
        </div>

        {/* Delivery Performance */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Delivery Performance</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            Driver-level statistics and failure rate analysis
          </p>
          <div className="mt-6 space-y-4">
            {[
              { driver: 'Dave M.', completed: 34, failed: 2, rate: '5.6%', avgTime: '23 min' },
              { driver: 'Steve K.', completed: 28, failed: 3, rate: '9.7%', avgTime: '28 min' },
              { driver: 'Mark T.', completed: 19, failed: 1, rate: '5.0%', avgTime: '25 min' },
            ].map((driver) => (
              <div key={driver.driver} className="flex items-center justify-between border-b border-[#e5e7eb] pb-4 last:border-0">
                <p className="text-sm font-[400] text-[#1a1a1a] w-24">{driver.driver}</p>
                <div className="flex gap-6 text-xs font-[400] tabular-nums text-[#6b7280]">
                  <span className="w-16 text-right text-[#10b981]">{driver.completed}</span>
                  <span className="w-16 text-right text-[#ef4444]">{driver.failed}</span>
                  <span className="w-16 text-right">{driver.rate}</span>
                  <span className="w-20 text-right">{driver.avgTime}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Attribution Report */}
        <div className="card-elevated">
          <h3 className="text-subheading text-[#1a1a1a]">Attribution Report</h3>
          <p className="mt-1 text-sm font-[400] text-[#6b7280]">
            Sales breakdown by referral source and channel
          </p>
          <div className="mt-6 h-48 rounded-[8px] border border-dashed border-[#e5e7eb] flex items-center justify-center bg-[#f9fafb]">
            <div className="text-center">
              <BarChart3 className="mx-auto h-10 w-10 text-[#3b82f6]" />
              <p className="mt-2 text-sm font-[400] text-[#6b7280]">
                Pie chart visualization will render here
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {[
              { source: 'Agent Codes', percentage: '68%', color: '[#3b82f6]' },
              { source: 'Direct Links', percentage: '22%', color: '[#10b981]' },
              { source: 'Manual Attribution', percentage: '10%', color: '[#60a5fa]' },
            ].map((item) => (
              <div key={item.source} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "h-3 w-3 rounded-full",
                    item.color === '[#3b82f6]' && "bg-[#3b82f6]",
                    item.color === '[#10b981]' && "bg-[#10b981]",
                    item.color === '[#60a5fa]' && "bg-[#60a5fa]"
                  )}></span>
                  <span className="text-sm font-[400] text-[#1a1a1a]">{item.source}</span>
                </div>
                <span className="text-sm font-[400] tabular-nums text-[#1a1a1a]">{item.percentage}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
