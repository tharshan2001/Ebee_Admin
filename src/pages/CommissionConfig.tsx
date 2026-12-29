import { useSaveMark } from '@/hooks/useSaveMark'
import { useState, useEffect } from 'react'
import { toast } from '@/lib/toast'
import { CalendarClock, Percent, Save } from 'lucide-react'
import { CheckIcon, InfoIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonStat } from '@/components/ui/skeleton'
import { KpiStrip } from '@/components/ui/kpi-strip'
import { commissionConfigService, type CommissionConfigResponse } from '../services'
import { formatDateTime } from '@/lib/date'

const PRESETS = [5, 10, 15, 20]
const HOLD_PRESETS = [7, 10, 14, 30]
const MAX_HOLD = 90
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

const releaseDay = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

export default function CommissionConfig() {
  const [config, setConfig] = useState<CommissionConfigResponse | null>(null)
  const [loading, setLoading] = useState(true)
  /** A new installation has no rate yet: the first one is set here. */
  const [unset, setUnset] = useState(false)
  const { mark, track } = useSaveMark()
  const [commissionRate, setCommissionRate] = useState('')
  const { mark: holdMark, track: trackHold } = useSaveMark()
  const [holdDays, setHoldDays] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const res = await commissionConfigService.getDefaultConfig()
        setConfig(res)
        setCommissionRate(String(res.commissionRate))
        setHoldDays(String(res.holdDays ?? 10))
      } catch (err: unknown) {
        if ((err as { response?: { status?: number } }).response?.status === 404) setUnset(true)
        else toast.error("Couldn't load commission config")
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const updated = await track(commissionConfigService.upsertDefaultConfig({
        commissionRate: parseFloat(commissionRate),
      }))
      setConfig(updated)
      if (!config) setHoldDays(String(updated.holdDays ?? 10))
      toast.success('Default commission config updated')
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Couldn't update commission config"))
    }
  }

  const handleSaveHold = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setConfig(await trackHold(commissionConfigService.upsertDefaultConfig({ holdDays: Number(holdDays) })))
      toast.success('Release date updated')
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Couldn't update the release date"))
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
            <h2 className="type-section">Default Commission Config</h2>
            <p className="text-sm text-muted-foreground">Loading configuration…</p>
          </div>
        </div>
        <SkeletonStat />
      </div>
    )
  }

  if (!config && !unset) {
    return <EmptyState icon={Percent} title="Couldn’t load the commission rate" description="It can’t be changed until it loads." action={<Button variant="outline" size="sm" onClick={() => window.location.reload()}>Try again</Button>} />
  }

  const holdValid = /^\d+$/.test(holdDays) && Number(holdDays) <= MAX_HOLD
  const hasChanges = config ? parseFloat(commissionRate) !== config.commissionRate : commissionRate !== ''

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Percent className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="type-section">Default Commission Config</h2>
            <p className="text-sm text-muted-foreground">
              Global commission rate applied to all agents by default.
            </p>
          </div>
        </div>
        {!config ? <Badge variant="warning">Not set yet</Badge> : config.isActive
          ? <Badge variant="success" className="gap-1"><CheckIcon className="h-3 w-3" /> Active</Badge>
          : <Badge variant="neutral">Inactive</Badge>}
      </div>

      <KpiStrip
        className="max-w-sm"
        items={[{ label: 'Current default rate', value: config ? `${config.commissionRate}%` : '—', icon: Percent, tone: 'info', hint: hasChanges ? 'Unsaved changes' : undefined, hintTone: 'warning' }]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Commission Rate</CardTitle>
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
                Example: a 10% rate means an agent earns LKR 100 on an LKR 1,000 order.
              </p>
              {!config ? <p className="mt-3 text-xs text-muted-foreground">Agents can be added once a rate is saved.</p> : <div className="mt-3 flex items-start gap-2 rounded-md bg-amber-50 p-2.5 text-amber-800 border border-amber-200">
                <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p className="text-xs leading-relaxed">
                  Saving a new rate will recalculate calculated and approved commissions that use the default config. Paid or processing commissions are not affected.
                </p>
              </div>}
            </div>
          </form>
        </CardContent>
        <CardFooter className="flex items-center justify-between border-t bg-muted/50 px-6 py-4">
          <p className="text-xs text-muted-foreground">
            {config && <>Last updated{' '}{config.updatedAt ? formatDateTime(config.updatedAt) : '—'}</>}
          </p>
          <Button
            type="submit"
            form="commission-form"
            disabled={!hasChanges}
            mark={mark}
            className="gap-2"
          >
            {!mark && <Save className="h-4 w-4" />}
            Save Changes
          </Button>
        </CardFooter>
      </Card>

      {config && <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-muted-foreground" /> Release date</CardTitle>
          <CardDescription>
            How long a commission is held after the order is delivered, in case it is returned.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form id="hold-form" onSubmit={handleSaveHold}>
            <Label htmlFor="hold-days" className="text-sm font-medium">Days after delivery</Label>
            <div className="mt-1.5 flex items-center gap-3">
              <Input id="hold-days" type="number" step="1" min="0" max={MAX_HOLD} required value={holdDays}
                onChange={(e) => setHoldDays(e.target.value)} aria-invalid={!holdValid}
                className="h-11 max-w-[180px] text-lg font-semibold" />
              <div className="flex flex-wrap gap-2">
                {HOLD_PRESETS.map((days) => (
                  <Button key={days} type="button" size="sm" className="min-w-[52px]"
                    variant={holdDays === String(days) ? 'default' : 'outline'} onClick={() => setHoldDays(String(days))}>
                    {days} days
                  </Button>
                ))}
              </div>
            </div>
            {holdValid
              ? <p className="mt-2 text-xs text-muted-foreground">
                  {Number(holdDays) === 0 ? 'Ready to pay the night the order is delivered.' : `An order delivered today is ready to pay the night of ${releaseDay(Number(holdDays))}.`}
                  {' '}This also moves commissions already on hold.
                </p>
              : <p className="mt-2 text-xs text-destructive" role="alert">Enter whole days, from 0 to {MAX_HOLD}.</p>}
          </form>
        </CardContent>
        <CardFooter className="flex justify-end border-t bg-muted/50 px-6 py-4">
          <Button type="submit" form="hold-form" mark={holdMark} className="gap-2"
            disabled={!holdValid || Number(holdDays) === (config.holdDays ?? 10)}>
            {!holdMark && <Save className="h-4 w-4" />}
            Save release date
          </Button>
        </CardFooter>
      </Card>}
    </div>
  )
}
