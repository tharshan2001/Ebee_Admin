import { BarChart3 } from 'lucide-react'
import { TrendingUpIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar } from 'recharts'
import { fmt, fmtCompact, fmtDate, fmtPct } from './dashboard-utils'
import type { SalesTrend, SalesBySource, SalesByStatus } from '@/services/reportService'

const STATUS_COLORS: Record<string, string> = {
  DELIVERED: '#059669',
  PENDING: '#d97706',
  SHIPPED: '#2563eb',
  PROCESSING: '#16a34a',
  CANCELLED: '#dc2626',
  RETURNED: '#9333ea',
  CONFIRMED: '#0891b2',
}

interface DashboardChartsProps {
  trendData: SalesTrend[]
  salesBySource: SalesBySource | null
  salesByStatus: SalesByStatus[]
  chartView: string
  onChartViewChange: (v: string) => void
}

export default function DashboardCharts({ trendData, salesBySource, salesByStatus, chartView, onChartViewChange }: DashboardChartsProps) {
  const trendKey = chartView === 'orders' ? 'totalOrders' : 'totalRevenue'

  return (
    <>
      <div className="grid grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <CardTitle>Revenue Trend</CardTitle>
              <Tabs value={chartView} onValueChange={onChartViewChange}>
                <TabsList className="h-7">
                  <TabsTrigger value="revenue" className="px-2 py-0.5 text-xs">Revenue</TabsTrigger>
                  <TabsTrigger value="orders" className="px-2 py-0.5 text-xs">Orders</TabsTrigger>
                  <TabsTrigger value="profit" className="px-2 py-0.5 text-xs">Profit</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div>
              {trendData.length === 0 ? (
                <EmptyState icon={TrendingUpIcon} title="No trend data" />
              ) : (
                <ResponsiveContainer width="100%" height={256}>
                  <AreaChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="spotGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity={0.15} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="period" tickFormatter={fmtDate} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                    <YAxis tickFormatter={chartView === 'orders' ? (String as never) : (fmtCompact as never)} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                    <Tooltip
                       
                      formatter={((value: number) => {
                        if (chartView === 'orders') return [String(value), 'Orders']
                        if (chartView === 'profit') return [`LKR ${fmt(value)}`, 'Profit']
                        return [`LKR ${fmt(value)}`, 'Revenue']
                      }) as any}
                       
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      labelFormatter={((l: any) => fmtDate(l as string)) as any}
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                    />
                    <Area
                      type="monotone"
                      dataKey={trendKey}
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#spotGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <CardTitle className="mb-4">Sales by Source</CardTitle>
            <div>
              <div>
                {!salesBySource || salesBySource.agent.totalRevenue + salesBySource.direct.totalRevenue <= 0 ? (
                  <EmptyState icon={BarChart3} title="No source data" />
                ) : (
                  <ResponsiveContainer width="100%" height={192}>
                    <PieChart>
                      <Pie data={[
                        { name: 'Agent', value: salesBySource.agent.totalRevenue },
                        { name: 'Direct', value: salesBySource.direct.totalRevenue },
                      ]} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                        <Cell fill="#059669" />
                        <Cell fill="#e5e7eb" />
                      </Pie>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      <Tooltip formatter={((value: number) => [`LKR ${fmt(value)}`, 'Revenue']) as any} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              {salesBySource && salesBySource.agent.totalRevenue + salesBySource.direct.totalRevenue > 0 && (
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-600" /> Agent</div>
                    <span className="tabular-nums text-foreground">{fmtPct(salesBySource.agent.percentageOfRevenue)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gray-200" /> Direct</div>
                    <span className="tabular-nums text-foreground">{fmtPct(salesBySource.direct.percentageOfRevenue)}</span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <CardTitle className="mb-4">Sales by Status</CardTitle>
          <div>
            {salesByStatus.length === 0 ? (
              <EmptyState icon={BarChart3} title="No status data" />
            ) : (
              <ResponsiveContainer width="100%" height={224}>
                <BarChart data={salesByStatus} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <YAxis tickFormatter={((v: number) => `LKR ${fmt(v)}`) as any} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <Tooltip formatter={((value: number) => [`LKR ${fmt(value)}`, 'Revenue']) as any} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="totalRevenue" radius={[4, 4, 0, 0]}>
                    {salesByStatus.map((e, i) => (
                      <Cell key={i} fill={STATUS_COLORS[e.status] || '#6b7280'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  )
}
