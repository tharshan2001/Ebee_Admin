import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { Person } from './orderFormTypes'
import { useListKeys } from './useListKeys'
import { useSearch } from './useSearch'

interface Props {
  id: string
  label: string
  placeholder: string
  value: Person | null
  onPick: (person: Person) => void
  onClear: () => void
  /** Must be stable: declare it outside the component. */
  search: (q: string) => Promise<Person[]>
  /** Offered without searching, such as "No agent". */
  always?: Person[]
  error?: string
}

/** A search box for one person; once chosen, their name with Change under it. */
export default function PersonPicker({ id, label, placeholder, value, onPick, onClear, search, always = [], error }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const found = useSearch(query, search)
  const text = query.trim().toLowerCase()
  const options = [...always.filter(p => p.name.toLowerCase().includes(text)), ...found.results]

  const pick = (person: Person) => {
    setQuery('')
    setOpen(false)
    onPick(person)
  }
  const keys = useListKeys({ open, setOpen, ids: options.map(p => p.id), onPick: i => pick(options[i]) })
  const showList = open && (options.length > 0 || !!text)

  return (
    <div className="min-w-0">
      <label htmlFor={value ? undefined : id} className="mb-1.5 block text-xs text-muted-foreground">{label}</label>
      {value ? (
        <div>
          <p className="truncate text-sm font-medium">{value.name}</p>
          <p className="truncate text-xs text-muted-foreground">{value.detail}</p>
          <button
            type="button"
            aria-label={`Change ${label.toLowerCase()}`}
            className="order-link mt-1.5"
            onClick={() => {
              onClear()
              setTimeout(() => document.getElementById(id)?.focus())
            }}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="relative">
          <Input
            id={id}
            data-testid={`${id}-input`}
            value={query}
            placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            {...keys.inputProps}
            onChange={e => { setQuery(e.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          />
          {found.loading && <Loader2 className="absolute right-3 top-3 size-4 animate-spin text-muted-foreground" />}
          {showList && (
            // Keeps the focus in the box, so choosing with the mouse isn't cut short by the blur.
            <div onMouseDown={e => e.preventDefault()} className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg">
              <div {...keys.listProps}>
                {options.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    {...keys.optionProps(i)}
                    className={cn('block w-full rounded-md px-2.5 py-1.5 text-left', keys.activeIndex === i && 'bg-muted')}
                    onClick={() => pick(p)}
                  >
                    <span className="block truncate text-sm">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.detail}</span>
                  </button>
                ))}
              </div>
              {found.failed ? (
                <p className="px-2.5 py-2 text-sm text-destructive" role="alert">Search failed. Try again.</p>
              ) : text && !found.loading && options.length === 0 && (
                <p className="px-2.5 py-2 text-sm text-muted-foreground">Nothing matches “{query.trim()}”.</p>
              )}
            </div>
          )}
          {error && <p id={`${id}-error`} data-order-error className="mt-1.5 animate-row-enter text-xs text-destructive" role="alert">{error}</p>}
        </div>
      )}
    </div>
  )
}
