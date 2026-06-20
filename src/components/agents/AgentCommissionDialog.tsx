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

      const updated = await agentService.updateAgent(agent.id, {
        agentCode: agent.agentCode,
        commissionType,
        commissionRate: commissionType === 'PERFORMANCE' ? parseFloat(commissionRate) : agent.commissionRate,
      })
      toast.success(`${updated.agentCode} commission updated`)
      onUpdate(updated)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Failed to update commission')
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
                <span className="text-sm font-medium">DEFAULT</span>
                <span className="text-[10px] opacity-70">Global config rate</span>
              </Button>
              <Button
                type="button"
                variant={commissionType === 'PERFORMANCE' ? 'default' : 'outline'}
                className="flex flex-col items-center gap-1 py-3 h-auto"
                onClick={() => { setCommissionType('PERFORMANCE'); setError(null) }}
              >
                <span className="text-sm font-medium">PERFORMANCE</span>
                <span className="text-[10px] opacity-70">Own custom rate</span>
              </Button>
            </div>
          </div>

          {commissionType === 'DEFAULT' && (
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">
                Agent uses the global <strong>default commission config</strong> rate.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Current rate: <strong>{agent.commissionRate}%</strong>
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
