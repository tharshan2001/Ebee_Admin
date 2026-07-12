import { useState, useEffect } from 'react'
import { toast } from '@/lib/toast'
import { Percent, Save, Loader2, Calendar, Tag, FileText } from 'lucide-react'
import { CheckIcon, ActivityIcon, InfoIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { SkeletonStat } from '@/components/ui/skeleton'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { commissionConfigService, type CommissionConfigResponse } from '../services'

const PRESETS = [5, 10, 15, 20]

export default function CommissionConfig() {
  const [config, setConfig] = useState<CommissionConfigResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [commissionRate, setCommissionRate] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const res = await commissionConfigService.getDefaultConfig()
        setConfig(res)
        setCommissionRate(String(res.commissionRate))
      } catch {
        toast.error('Could not load default commission config.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const updated = await commissionConfigService.upsertDefaultConfig({
        commissionRate: parseFloat(commissionRate),
      })
      setConfig(updated)
      toast.success('Default commission config updated')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not update commission config.')
    } finally {
      setSaving(false)
    }
  }

  const applyPreset = (rate: number) => {
    setCommissionRate(String(rate))
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center gap-3">
          <Percent className="h-6 w-6 text-muted-foreground" />
          <div>
            <h2 className="text-lg font-semibold font-display">Default Commission Config</h2>
            <p className="text-sm text-muted-foreground">Loading configuration…</p>
          </div>
        </div>
        <SkeletonStat />
      </div>
    )
  }

  const hasChanges = config && parseFloat(commissionRate) !== config.commissionRate

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Percent className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold font-display">Default Commission Config</h2>
            <p className="text-sm text-muted-foreground">
              Global commission rate applied to all agents by default.
            </p>
          </div>
        </div>
        <Badge variant="success" className="gap-1">
          <CheckIcon className="h-3 w-3" />
          Active
        </Badge>
      </div>

      <MetricCard
        icon={() => <KpiSquircleIcon icon={Percent} gradient="from-blue-400 to-blue-600" />}
        variant="squircle"
        label="Current default rate"
        value={`${config?.commissionRate ?? 0}%`}
        trend={hasChanges ? { value: 'unsaved changes', direction: 'up' } : undefined}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Commission Rate</CardTitle>
          <CardDescription>
            Set the percentage commission agents earn on each eligible order.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form id="commission-form" onSubmit={handleSave} className="space-y-4">
            <div>
              <Label htmlFor="rate" className="text-sm font-medium">
                Rate (%)
              </Label>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="relative flex-1 max-w-[180px]">
                  <Input
                    id="rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(e.target.value)}
                    required
                    placeholder="0.00"
                    className="h-11 pr-10 text-lg font-semibold"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
                    %
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((rate) => (
                    <Button
                      key={rate}
                      type="button"
                      variant={commissionRate === String(rate) ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => applyPreset(rate)}
                      className="min-w-[52px]"
                    >
                      {rate}%
                    </Button>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Example: a 10% rate means an agent earns Rs. 100 on a Rs. 1,000 order.
              </p>
              <div className="mt-3 flex items-start gap-2 rounded-md bg-amber-50 p-2.5 text-amber-800 border border-amber-200">
                <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p className="text-xs leading-relaxed">
                  Saving a new rate will recalculate calculated and approved commissions that use the default config. Paid or processing commissions are not affected.
                </p>
              </div>
            </div>
          </form>

          <Separator />

          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Configuration details</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <FileText className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Name</p>
                  <p className="text-sm font-medium">{config?.name ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <Tag className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Applies to</p>
                  <p className="text-sm font-medium">{config?.appliesTo ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Effective from</p>
                  <p className="text-sm font-medium">
                    {config?.effectiveFrom
                      ? new Date(config.effectiveFrom).toLocaleDateString()
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <ActivityIcon className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="text-sm font-medium">{config?.isActive ? 'Active' : 'Inactive'}</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between border-t bg-muted/50 px-6 py-4">
          <p className="text-xs text-muted-foreground">
            Last updated{' '}
            {config?.updatedAt ? new Date(config.updatedAt).toLocaleString() : '—'}
          </p>
          <Button
            type="submit"
            form="commission-form"
            disabled={saving || !hasChanges}
            className="gap-2"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
