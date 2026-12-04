import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { assistantService, type ActionPreview } from '@/services/assistantService'
import BeeMascot from './BeeMascot'
import { errorMessage } from './errorMessage'

interface Props {
  action: ActionPreview
  onChange: (action: ActionPreview) => void
  onOpen: (route: string) => void
}

/** What will be done, with the only two buttons in the chat: nothing changes without a click here. */
export default function ActionCard({ action, onChange, onOpen }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (work: () => Promise<ActionPreview>) => {
    setBusy(true)
    setError('')
    try {
      onChange(await work())
    } catch (err) {
      setError(errorMessage(err, "That didn't go through. Check before trying again."))
    } finally {
      setBusy(false)
    }
  }
  const approve = () => run(() => assistantService.approve(action.id))
  const reject = () => run(async () => {
    await assistantService.reject(action.id)
    return { ...action, status: 'REJECTED' }
  })

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3" data-testid="assistant-action">
      <h3 className="text-sm font-semibold text-foreground">{action.title}</h3>
      <dl className="divide-y divide-border">
        {action.lines.map(line => (
          <div key={line.label} className="flex justify-between gap-3 py-1.5 text-sm">
            <dt className="text-muted-foreground">{line.label}</dt>
            <dd className="min-w-0 break-words text-right tabular-nums text-foreground">{line.value}</dd>
          </div>
        ))}
      </dl>
      {action.status === 'PENDING' && (
        <>
          {action.note && <p className="text-xs text-muted-foreground">{action.note}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={approve} disabled={busy}>{busy ? 'Working…' : action.approveLabel}</Button>
            <Button size="sm" variant="outline" onClick={reject} disabled={busy}>Cancel</Button>
          </div>
        </>
      )}
      {action.status === 'REJECTED' && <p className="text-sm text-muted-foreground">Not done. Nothing was changed by this one.</p>}
      {action.result && (
        <div className="flex items-center gap-2">
          <BeeMascot head mood="happy" className="h-8" />
          <button type="button" onClick={() => onOpen(action.result!.route)}
            className="inline-flex items-center gap-1 rounded-sm text-left text-sm font-semibold text-emerald-700 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400">
            {action.result.label} <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
