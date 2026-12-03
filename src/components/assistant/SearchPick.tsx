import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export interface Option {
  id: string
  label: string
}

interface Props {
  label: string
  chosen: Option | null
  search: (query: string) => Promise<Option[]>
  onChoose: (option: Option | null) => void
}

/** Type to search, click to choose. */
export default function SearchPick({ label, chosen, search, onChoose }: Props) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ query: string; options: Option[] } | null>(null)
  const wanted = query.trim()

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    const timer = setTimeout(() => {
      search(wanted)
        .then(options => { if (!cancelled) setFound({ query: wanted, options: options.slice(0, 5) }) })
        .catch(() => { if (!cancelled) setFound({ query: wanted, options: [] }) })
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [wanted, search])

  if (chosen) {
    return (
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm"><span className="text-muted-foreground">{label}: </span>{chosen.label}</p>
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onChoose(null)}>Change</Button>
      </div>
    )
  }
  return (
    <div>
      <Input aria-label={label} placeholder={`${label}: type to search`} value={query} onChange={e => setQuery(e.target.value)} />
      {wanted && found?.query === wanted && (
        <ul className="mt-1 rounded-lg border border-border">
          {found.options.length === 0 && <li className="px-3 py-1.5 text-xs text-muted-foreground">No match</li>}
          {found.options.map(option => (
            <li key={option.id}>
              <button type="button" className="w-full truncate px-3 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => { onChoose(option); setQuery('') }}>
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
