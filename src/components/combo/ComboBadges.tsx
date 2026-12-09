import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ComboResponse } from '@/types/combo'
import { money } from './comboPresentation'

export function RuleBadge({ combo }: { combo: ComboResponse }) {
  if (!combo.rule) return <Badge variant="outline" className="text-xs">No offer</Badge>
  if (combo.rule.ruleType === 'FREE_PRODUCT') {
    return <Badge variant="success" className="text-xs">Free product</Badge>
  }
  if (combo.rule.ruleType === 'DISCOUNT') {
    const label = combo.rule.discountType === 'PERCENTAGE'
      ? `${combo.rule.discountValue}% off`
      : `${money(combo.rule.discountValue ?? 0)} off`
    return <Badge variant="warning" className="text-xs">{label}</Badge>
  }
  return null
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-xs',
        active
          ? 'border-brand-green/30 bg-brand-green/10 text-brand-green-deep'
          : 'border-border bg-muted/40 text-muted-foreground'
      )}
    >
      {active ? 'Active' : 'Inactive'}
    </Badge>
  )
}
