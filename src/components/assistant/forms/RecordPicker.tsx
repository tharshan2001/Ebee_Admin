import { useEffect, useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage } from '../errorMessage'
import type { FormDefinition, Option } from './types'

const SHOWN = 8

interface Props {
  source: NonNullable<FormDefinition['record']>
  disabled: boolean
  onPick: (option: Option) => void
}

/** Finds the record a change is about. */
export default function RecordPicker({ source, disabled, onPick }: Props) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ query: string; options: Option[]; error?: string }>()

  useEffect(() => {
    let gone = false
    const timer = setTimeout(() => {
      source.find(query)
        .then(options => { if (!gone) setFound({ query, options }) })
        .catch(err => { if (!gone) setFound({ query, options: [], error: errorMessage(err, "Couldn't search just now.") }) })
    }, query ? 300 : 0)
    return () => { gone = true; clearTimeout(timer) }
  }, [source, query])

  const current = found?.query === query ? found : undefined

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs text-muted-foreground">Which {source.noun}?</Label>
      <Input id={id} value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search for a ${source.noun}`} />
      {!current ? <p className="text-xs text-muted-foreground">Searching…</p>
        : current.error ? <p role="alert" className="text-destructive">{current.error}</p>
          : current.options.length === 0 ? <p className="text-xs text-muted-foreground">{query ? 'Nothing matches.' : 'Type to search.'}</p>
            : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {current.options.slice(0, SHOWN).map(option => (
                  <li key={option.value}>
                    <button type="button" disabled={disabled} onClick={() => onPick(option)}
                      className="w-full px-2 py-1.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
                      {option.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
      {current && current.options.length > SHOWN && <p className="text-xs text-muted-foreground">Type more to narrow it down.</p>}
    </div>
  )
}
