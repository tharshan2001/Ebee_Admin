import type { ComboResponse } from '@/types/combo'

export type AvailabilityTone = 'success' | 'warning' | 'error' | 'neutral'

export const availabilityDot: Record<AvailabilityTone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  error: 'bg-destructive',
  neutral: 'bg-muted-foreground/40',
}

export function money(value: number): string {
  return `LKR ${value.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function stockLabel(stock: number | null): string {
  if (stock == null) return 'Stock unavailable'
  if (stock <= 0) return 'Out of stock'
  return `${stock} in stock`
}

export function comboAvailability(combo: ComboResponse): { label: string; detail: string; tone: AvailabilityTone } {
  const make = combo.availableQuantity
  if (make == null) return { label: 'Unknown', detail: 'No stock data', tone: 'neutral' }
  if (make <= 0) return { label: 'Out of stock', detail: 'None can be made', tone: 'error' }
  if (make <= 5) return { label: `${make} can be made`, detail: 'Low availability', tone: 'warning' }
  return { label: `${make} can be made`, detail: 'Ready to sell', tone: 'success' }
}

export function comboMargin(combo: ComboResponse): number | null {
  if (combo.profitPercent != null) return combo.profitPercent
  if (combo.costTotal <= 0) return null
  return (combo.comboPrice / combo.costTotal - 1) * 100
}
