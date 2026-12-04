import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import RecordPicker from './RecordPicker'
import { asked, empty, shown, starting } from './values'
import type { Field, Option, Value, Values } from './types'

const control = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring'

interface Props {
  field: Field
  value: Value | undefined
  options: Option[]
  /** The choices are still being read. */
  loading?: boolean
  onChange: (value: Value) => void
}

/** Several of the choices, ticked. */
function Ticks({ field, value, options, loading, onChange }: Props) {
  const chosen = (value as Option[] | undefined) ?? []
  return (
    <fieldset className="space-y-1">
      <legend className="text-xs text-muted-foreground">{field.label}{field.required && ' *'}</legend>
      {options.length === 0 ? <p className="text-xs text-muted-foreground">{loading ? 'Loading…' : field.none}</p> : (
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border p-2">
          {options.map(option => {
            const ticked = chosen.some(c => c.value === option.value)
            return (
              <label key={option.value} className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" checked={ticked}
                  onChange={() => onChange(ticked ? chosen.filter(c => c.value !== option.value) : [...chosen, option])} />
                <span>{option.label}</span>
              </label>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}

/** The lines of a list, such as the products on an order. */
function Lines({ field, value, onChange }: Pick<Props, 'field' | 'value' | 'onChange'>) {
  const rows = (value as Values[] | undefined) ?? []
  const columns = field.columns!
  const change = (index: number, key: string, next: Value) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: next } : row)))
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs text-muted-foreground">{field.label}{field.required && ' *'}</legend>
      {rows.map((row, index) => (
        <div key={index} className="space-y-2 rounded-md border border-border p-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">{field.line} {index + 1}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(rows.filter((_, i) => i !== index))}>Remove</Button>
          </div>
          {asked(columns, row).map(column => (
            <FieldInput key={column.key} field={column} value={row[column.key]}
              options={Array.isArray(column.options) ? column.options : []} onChange={next => change(index, column.key, next)} />
          ))}
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={() => onChange([...rows, starting(columns)])}>Add {field.line!.toLowerCase()}</Button>
    </fieldset>
  )
}

export default function FieldInput(props: Props) {
  const { field, value, options, onChange } = props
  const id = useId()
  if (field.type === 'multi') return <Ticks {...props} />
  if (field.type === 'lines') return <Lines field={field} value={value} onChange={onChange} />
  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value === true} onChange={e => onChange(e.target.checked)} />
        {field.label}
      </label>
    )
  }
  if (field.type === 'search') {
    return empty(value) ? (
      <RecordPicker noun={field.label.toLowerCase()} find={field.find!} onPick={onChange} />
    ) : (
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{field.label}{field.required && ' *'}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 break-words">{shown(field, value, [])}</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange('')}>Change</Button>
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{field.label}{field.required && ' *'}</Label>
      {field.type === 'select' ? (
        <select id={id} className={control} value={String(value ?? '')} onChange={e => onChange(e.target.value)}>
          <option value="">{field.required ? 'Choose…' : 'None'}</option>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : field.type === 'textarea' ? (
        <Textarea id={id} rows={2} value={String(value ?? '')} onChange={e => onChange(e.target.value)} />
      ) : field.type === 'files' ? (
        <>
          <Input id={id} type="file" accept={field.accept} multiple={field.multiple}
            onChange={e => onChange(Array.from(e.target.files ?? []))} />
          {/* A file input forgets its choice when redrawn; the chosen names are kept here. */}
          {!empty(value) && <p className="text-xs text-muted-foreground">Chosen: {shown(field, value, [])}</p>}
        </>
      ) : (
        <Input id={id} type={field.type} min={field.type === 'number' ? 0 : undefined} step={field.type === 'number' ? 'any' : undefined}
          value={String(value ?? '')} onChange={e => onChange(e.target.value)} />
      )}
      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
    </div>
  )
}
