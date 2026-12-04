import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { errorMessage } from './errorMessage'
import RecordPicker from './forms/RecordPicker'
import type { Found, FormState } from './forms/types'
import { VIEWS } from './views'

interface Props {
  name: string
  query: string
  state?: FormState
  onChange: (state: FormState) => void
  onOpen: (route: string) => void
}

/** Finds a record and shows it. It is read with the admin's own sign-in, and stays in this window. */
export default function DetailsCard({ name, query, state, onChange, onOpen }: Props) {
  const view = VIEWS[name]
  const [opening, setOpening] = useState(false)
  if (!view) return <p className="text-sm text-muted-foreground">This version of the app can't show that yet.</p>

  const open = async (option: Found) => {
    setOpening(true)
    try {
      onChange({ step: 'view', values: {}, details: await view.load(option.value) })
    } catch (err) {
      onChange({ step: 'pick', values: {}, error: errorMessage(err, "Couldn't open that record.") })
    } finally {
      setOpening(false)
    }
  }
  const shown = state?.step === 'view' ? state.details : undefined

  return (
    <section aria-label={shown?.title ?? `Find a ${view.noun}`} className="space-y-3 rounded-xl border border-border p-3 text-sm">
      {shown ? (
        <>
          <h4 className="font-semibold">{shown.title}</h4>
          <dl className="divide-y divide-border">
            {shown.rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 py-1">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => onOpen(shown.route)} className="inline-flex items-center gap-1 rounded-sm font-semibold text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400">
              See it in Ebee <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ step: 'pick', values: {} })}>Look up another</Button>
          </div>
        </>
      ) : (
        <>
          {/* Looking up another starts empty; the first search starts with what was asked for. */}
          <RecordPicker noun={view.noun} find={view.find} disabled={opening} initialQuery={state ? '' : query} onOnly={open} onPick={open} />
          {state?.error && <p role="alert" className="text-destructive">{state.error}</p>}
        </>
      )}
    </section>
  )
}
