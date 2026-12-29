import { useState } from 'react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { agentService, type AgentResponse } from '../../services'

interface Props {
  isOpen: boolean
  onClose: () => void
  agent: AgentResponse
  onUpdate: (updated: AgentResponse) => void
}

export default function AgentCommissionDialog({ isOpen, onClose, agent, onUpdate }: Props) {
  const [commissionType, setCommissionType] = useState<'DEFAULT' | 'PERFORMANCE'>(agent.commissionType)
  const [commissionRate, setCommissionRate] = useState(String(agent.commissionRate || ''))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSave = async () => {
    if (commissionType === 'PERFORMANCE') {
      const parsed = parseFloat(commissionRate)
      if (isNaN(parsed) || parsed <= 0) {
        setError('Enter a valid commission rate')
        return
      }
    }

    try {
      setSaving(true)
      setError(null)

      const rate = commissionType === 'PERFORMANCE' ? parseFloat(commissionRate) : agent.commissionRate
      const updated = await agentService.updateCommissionRate(agent.id, rate, commissionType)
      toast.success(`${updated.agentCode} commission updated`)
      onUpdate(updated)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update commission")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Commission Settings — {agent.agentCode}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <Label className="text-sm font-normal text-muted-foreground mb-2 block">Commission Type</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={commissionType === 'DEFAULT' ? 'default' : 'outline'}
                className="flex flex-col items-center gap-1 py-3 h-auto"
                onClick={() => { setCommissionType('DEFAULT'); setError(null) }}
              >
                <span className="text-sm font-medium">Default</span>
                <span className="text-xs opacity-70">Same as everyone</span>
              </Button>
              <Button
                type="button"
                variant={commissionType === 'PERFORMANCE' ? 'default' : 'outline'}
                className="flex flex-col items-center gap-1 py-3 h-auto"
                onClick={() => { setCommissionType('PERFORMANCE'); setError(null) }}
              >
                <span className="text-sm font-medium">Own rate</span>
                <span className="text-xs opacity-70">Only for this agent</span>
              </Button>
            </div>
          </div>

          {commissionType === 'DEFAULT' && (
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">
                Agent uses the global <strong>default commission config</strong> rate.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {agent.commissionType === 'DEFAULT' ? <>Current rate: <strong>{agent.effectiveCommissionRate ?? agent.commissionRate}%</strong></> : 'Save to use it for this agent.'}
              </p>
            </div>
          )}

          {commissionType === 'PERFORMANCE' && (
            <div>
              <Label htmlFor="commissionRate" className="text-sm font-normal text-muted-foreground mb-1 block">
                Commission Rate (%) *
              </Label>
              <Input
                id="commissionRate"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                placeholder="e.g., 15.0"
                className="w-full"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          {(commissionType !== agent.commissionType || (commissionType === 'PERFORMANCE' && commissionRate !== String(agent.commissionRate))) && (
            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
