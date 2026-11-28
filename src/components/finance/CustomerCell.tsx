import { Link } from 'react-router-dom'

/** Who the row is about: initials, name (linking to the customer) and phone. */
export function CustomerCell({ id, name, phone }: { id: string; name: string; phone: string }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{initials}</span>
      <div className="min-w-0">
        <Link to={`/customers/${id}`} onClick={e => e.stopPropagation()} className="block truncate text-sm font-medium text-foreground hover:underline">{name}</Link>
        <span className="text-xs tabular-nums text-muted-foreground">{phone}</span>
      </div>
    </div>
  )
}
