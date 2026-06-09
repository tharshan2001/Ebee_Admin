import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { BarChart3, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function Reports() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center justify-between">

          <Button variant="outline" className="flex items-center gap-2 ml-auto">
            <Download className="h-4 w-4" />
            Export All
          </Button>
        </div>
      </div>

      {/* Report Cards */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <motion.div variants={staggerItem}>{/* Agent Performance Report */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-base font-medium text-foreground">Agent Performance Report</h3>
            <p className="mt-1 text-sm text-steel">
              Exportable spreadsheet with sales, commissions, and lock status
            </p>
            <div className="mt-6 space-y-4">
              {[
                { name: 'Sarah K.', sales: 'LKR 24,500', commissions: 'LKR 1,715', locked: 'LKR 890', paid: 'LKR 825', avg: 'LKR 875' },
                { name: 'Mike R.', sales: 'LKR 19,800', commissions: 'LKR 1,386', locked: 'LKR 650', paid: 'LKR 736', avg: 'LKR 825' },
                { name: 'Lisa M.', sales: 'LKR 15,200', commissions: 'LKR 1,064', locked: 'LKR 420', paid: 'LKR 644', avg: 'LKR 800' },
              ].map((agent) => (
                <div key={agent.name} className="flex items-center justify-between border-b border-hairline-soft pb-4 last:border-0">
                  <p className="text-sm font-medium text-foreground w-24">{agent.name}</p>
                  <div className="flex gap-6 text-xs tabular-nums text-steel">
                    <span className="w-20 text-right">{agent.sales}</span>
                    <span className="w-20 text-right">{agent.commissions}</span>
                    <span className="w-16 text-right text-amber-600">{agent.locked}</span>
                    <span className="w-16 text-right text-emerald-500">{agent.paid}</span>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" className="mt-6 w-full">Download Full Report</Button>
          </CardContent>
        </Card>
        </motion.div>

        <motion.div variants={staggerItem}>{/* Commission Liability Report */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-base font-medium text-foreground">Commission Liability Report</h3>
            <p className="mt-1 text-sm text-steel">
              Real-time financial exposure for cash flow forecasting
            </p>
            <div className="mt-6 space-y-4">
              {[
                { status: 'Locked (10-day hold)', amount: 'LKR 12,450', count: 47, color: 'amber' },
                { status: 'Payable (ready)', amount: 'LKR 8,230', count: 31, color: 'emerald' },
                { status: 'Paid this month', amount: 'LKR 23,410', count: 89, color: 'blue' },
                { status: 'Reversed (returns)', amount: 'LKR 1,650', count: 8, color: 'red' },
              ].map((item) => (
                <div key={item.status} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={cn(
                      "h-3 w-3 rounded-full",
                      item.color === 'amber' && "bg-amber-600",
                      item.color === 'emerald' && "bg-emerald-500",
                      item.color === 'blue' && "bg-ink",
                      item.color === 'red' && "bg-destructive"
                    )}></span>
                    <span className="text-sm font-medium text-foreground">{item.status}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium tabular-nums text-foreground">{item.amount}</p>
                    <p className="text-xs text-steel">{item.count} commissions</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-lg bg-surface p-4 border border-border">
              <p className="text-sm font-medium text-foreground">
                Total Liability: <span className="tabular-nums">LKR 20,680</span>
              </p>
              <p className="mt-1 text-xs text-steel">
                Sum of Locked + Payable commissions (excludes paid/reversed)
              </p>
            </div>
          </CardContent>
        </Card>
        </motion.div>

        <motion.div variants={staggerItem}>{/* Delivery Performance */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-base font-medium text-foreground">Delivery Performance</h3>
            <p className="mt-1 text-sm text-steel">
              Driver-level statistics and failure rate analysis
            </p>
            <div className="mt-6 space-y-4">
              {[
                { driver: 'Dave M.', completed: 34, failed: 2, rate: '5.6%', avgTime: '23 min' },
                { driver: 'Steve K.', completed: 28, failed: 3, rate: '9.7%', avgTime: '28 min' },
                { driver: 'Mark T.', completed: 19, failed: 1, rate: '5.0%', avgTime: '25 min' },
              ].map((driver) => (
                <div key={driver.driver} className="flex items-center justify-between border-b border-hairline-soft pb-4 last:border-0">
                  <p className="text-sm font-medium text-foreground w-24">{driver.driver}</p>
                  <div className="flex gap-6 text-xs tabular-nums text-steel">
                    <span className="w-16 text-right text-emerald-500">{driver.completed}</span>
                    <span className="w-16 text-right text-destructive">{driver.failed}</span>
                    <span className="w-16 text-right">{driver.rate}</span>
                    <span className="w-20 text-right">{driver.avgTime}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        </motion.div>

        <motion.div variants={staggerItem}>{/* Attribution Report */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-base font-medium text-foreground">Attribution Report</h3>
            <p className="mt-1 text-sm text-steel">
              Sales breakdown by referral source and channel
            </p>
            <div className="mt-6 flex h-48 items-center justify-center rounded-lg border border-dashed border-border bg-surface">
              <div className="text-center">
                <BarChart3 className="mx-auto h-10 w-10 text-ink" />
                <p className="mt-2 text-sm text-steel">
                  Pie chart visualization will render here
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {[
                { source: 'Agent Codes', percentage: '68%', color: 'blue' },
                { source: 'Direct Links', percentage: '22%', color: 'emerald' },
                { source: 'Manual Attribution', percentage: '10%', color: 'light-blue' },
              ].map((item) => (
                <div key={item.source} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "h-3 w-3 rounded-full",
                      item.color === 'blue' && "bg-ink",
                      item.color === 'emerald' && "bg-emerald-500",
                      item.color === 'light-blue' && "bg-blue-400"
                    )}></span>
                    <span className="text-sm font-medium text-foreground">{item.source}</span>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-foreground">{item.percentage}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
