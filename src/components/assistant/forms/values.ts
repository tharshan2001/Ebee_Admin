import type { Field, Option, Value, Values } from './types'

export function starting(fields: Field[]): Values {
  return Object.fromEntries(fields.map(f => [f.key, f.initial?.() ?? (f.type === 'checkbox' ? false : f.type === 'files' || f.type === 'lines' || f.type === 'multi' ? [] : '')]))
}

export function empty(value: Value | undefined) {
  if (Array.isArray(value)) return value.length === 0
  return typeof value === 'object' ? false : !String(value ?? '').trim()
}

export const asked = (fields: Field[], values: Values) => fields.filter(f => !f.when || f.when(values))

export function shown(field: Field, value: Value | undefined, options: Option[]): string {
  if (field.type === 'checkbox') return value ? 'Yes' : 'No'
  if (empty(value)) return '—'
  if (field.type === 'files') return (value as File[]).map(file => file.name).join(', ')
  if (field.type === 'search') return (value as Option).label
  if (field.type === 'multi') return (value as Option[]).map(o => o.label).join('\n')
  if (field.type === 'lines') {
    return (value as Values[]).map(row => asked(field.columns!, row).filter(c => !empty(row[c.key]))
      .map((c, i) => (i === 0 ? '' : `${c.label.charAt(0).toLowerCase()}${c.label.slice(1)} `) + shown(c, row[c.key], Array.isArray(c.options) ? c.options : []))
      .join(', ')).join('\n')
  }
  return options.find(o => o.value === value)?.label ?? String(value)
}

/** The first thing still to be filled in, said for a person; null when nothing is. */
export function missing(fields: Field[], values: Values): string | null {
  for (const field of asked(fields, values)) {
    if (field.required && empty(values[field.key])) return `Fill in ${field.label}.`
    if (field.type !== 'lines') continue
    const rows = (values[field.key] as Values[] | undefined) ?? []
    for (const [i, row] of rows.entries()) {
      const gap = missing(field.columns!, row)
      if (gap) return `${field.line} ${i + 1}: ${gap}`
    }
  }
  return null
}
