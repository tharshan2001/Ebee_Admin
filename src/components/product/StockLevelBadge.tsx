import { Badge } from '@/components/ui/badge'
import type { StockLevel } from './stockLevel'

/** Says low or out in words, so it doesn't rest on colour alone. Nothing to say when stock is fine. */
export function StockLevelBadge({ level }: { level: StockLevel }) {
  if (level === 'ok') return null
  return <Badge variant={level === 'out' ? 'error' : 'warning'}>{level === 'out' ? 'Out' : 'Low'}</Badge>
}
