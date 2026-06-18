import { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { toast } from '@/lib/toast'
import { Percent, Save, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SkeletonStat } from '@/components/ui/skeleton'
import { commissionConfigService, type CommissionConfigResponse } from '../services'

export default function CommissionConfig() {
  const [config, setConfig] = useState<CommissionConfigResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [commissionRate, setCommissionRate] = useState('')
  const [appliesTo, setAppliesTo] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const res = await commissionConfigService.getDefaultConfig()
        setConfig(res)
        setName(res.name)
        setCommissionRate(String(res.commissionRate))
        setAppliesTo(res.appliesTo)
      } catch {
        toast.error('Failed to load default commission config')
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
        name,
        commissionRate: parseFloat(commissionRate),
        appliesTo,
      })
      setConfig(updated)
      toast.success('Default commission config updated')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update commission config')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Percent className="h-6 w-6 text-muted-foreground" />
          <div>
            <h2 className="text-lg font-semibold">Default Commission Config</h2>
            <p className="text-sm text-muted-foreground">Loading configuration…</p>
          </div>
        </div>
        <SkeletonStat />
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Percent className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Default Commission Config</h2>
          <p className="text-sm text-muted-foreground">
            {config ? 'Last updated ' + new Date(config.updatedAt).toLocaleDateString() : 'Set the default commission rate'}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-5 max-w-lg">
            <div>
              <Label htmlFor="name" className="text-xs text-muted-foreground mb-1.5 block">Config Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Default Agent Commission"
                className="h-9 text-sm"
              />
            </div>

            <div>
              <Label htmlFor="rate" className="text-xs text-muted-foreground mb-1.5 block">Commission Rate (%)</Label>
              <Input
                id="rate"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                required
                placeholder="e.g. 5.0"
                className="h-9 text-sm"
              />
            </div>

            <div>
              <Label htmlFor="appliesTo" className="text-xs text-muted-foreground mb-1.5 block">Applies To</Label>
              <Input
                id="appliesTo"
                value={appliesTo}
                onChange={(e) => setAppliesTo(e.target.value)}
                required
                placeholder="e.g. ALL_AGENTS"
                className="h-9 text-sm"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" disabled={saving} className="gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving…' : 'Save Configuration'}
              </Button>
              {config && (
                <p className="text-xs text-muted-foreground">
                  Current rate: <strong>{config.commissionRate}%</strong>
                </p>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  )
}
