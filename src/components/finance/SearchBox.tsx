import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

interface Props { value: string; onChange: (value: string) => void; placeholder?: string }

export function SearchBox({ value, onChange, placeholder = 'Search by name or phone' }: Props) {
  return (
    <div className="relative w-full max-w-xs">
      <Search aria-hidden="true" className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input aria-label={placeholder} placeholder={placeholder} value={value}
        onChange={e => onChange(e.target.value)} className="h-8 pl-8 text-sm" />
    </div>
  )
}
