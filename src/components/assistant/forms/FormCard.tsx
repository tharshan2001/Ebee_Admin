import { useEffect, useId, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage } from '../errorMessage'
import { differs } from './changes'
import { FORMS } from './index'
import RecordPicker from './RecordPicker'
import type { Field, FormState, Option, Value, Values } from './types'

const MAX_FILE_BYTES = 5 * 1024 * 1024
const control = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring'

interface Props {
  name: string
  title: string | null
  state?: FormState
  onChange: (state: FormState) => void
  onOpen: (route: string) => void
}

function starting(fields: Field[]): Values {
  return Object.fromEntries(fields.map(f => [f.key, f.initial?.() ?? (f.type === 'checkbox' ? false : f.type === 'files' ? [] : '')]))
}

function empty(value: Value | undefined) {
  return Array.isArray(value) ? value.length === 0 : !String(value ?? '').trim()
}

function shown(field: Field, value: Value | undefined, options: Option[]) {
  if (field.type === 'checkbox') return value ? 'Yes' : 'No'
  if (empty(value)) return '—'
  if (Array.isArray(value)) return value.map(file => file.name).join(', ')
  return options.find(o => o.value === value)?.label ?? String(value)
}

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const reader = new FileReader()
    reader.onload = () => setUrl(String(reader.result))
    reader.readAsDataURL(file)
    return () => reader.abort()
  }, [file])
  return <img src={url} alt={file.name} className="h-16 w-16 rounded-md border border-border object-cover" />
}

/** A form in the chat: fill in, check the summary, then save. Nothing is saved before the second step. */
export default function FormCard({ name, title, state, onChange, onOpen }: Props) {
  const definition = FORMS[name]
  const id = useId()
  const [loaded, setLoaded] = useState<Record<string, Option[]>>({})
  const [loadError, setLoadError] = useState('')
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    let gone = false
    definition?.fields.forEach(field => {
      if (typeof field.options !== 'function') return
      field.options()
        .then(options => { if (!gone) setLoaded(all => ({ ...all, [field.key]: options })) })
        .catch(err => { if (!gone) setLoadError(errorMessage(err, `Couldn't load the choices for ${field.label}.`)) })
    })
    return () => { gone = true }
  }, [definition])

  if (!definition) return <p className="text-sm text-muted-foreground">This version of the app doesn't have that form yet.</p>

  const current: FormState = state ?? { step: definition.record ? 'pick' : 'fill', values: starting(definition.fields) }
  const { step, values, picked } = current
  const fields = definition.fields.filter(f => !f.when || f.when(values))
  const optionsOf = (f: Field) => {
    const options = Array.isArray(f.options) ? f.options : loaded[f.key] ?? []
    // A record can hold a value that is no longer offered, such as a renamed category: it must not look unset.
    const held = String(picked?.before[f.key] ?? '')
    return f.type === 'select' && held && !options.some(o => o.value === held) ? [...options, { value: held, label: `${held} (current)` }] : options
  }
  const set = (key: string, value: Value) => onChange({ step: 'fill', values: { ...values, [key]: value }, picked })
  const editing = !!picked && !definition.confirm
  const changed = editing ? fields.filter(f => differs(values[f.key], picked.before[f.key])) : fields
  const back = () => onChange(definition.record ? { step: 'pick', values: {} } : { step: 'fill', values })
  const cancel = () => onChange({ step: 'cancelled', values, picked })

  const pick = async (option: Option) => {
    setPicking(true)
    try {
      const before = await definition.record!.load(option.value)
      onChange({ step: definition.confirm ? 'review' : 'fill', values: { ...before }, picked: { id: option.value, label: option.label, before } })
    } catch (err) {
      onChange({ step: 'pick', values, error: errorMessage(err, "Couldn't open that record.") })
    } finally {
      setPicking(false)
    }
  }

  const review = (event: FormEvent) => {
    event.preventDefault()
    const missing = fields.find(f => f.required && empty(values[f.key]))
    const tooBig = fields.flatMap(f => (f.type === 'files' ? (values[f.key] as File[]) : [])).find(file => file.size > MAX_FILE_BYTES)
    const error = missing ? `Fill in ${missing.label}.`
      : tooBig ? `${tooBig.name} is larger than 5 MB.`
        : definition.check?.(values, picked?.before)
          ?? (editing && changed.length === 0 ? 'Nothing is changed yet.' : null)
    onChange(error ? { step: 'fill', values, picked, error } : { step: 'review', values, picked })
  }

  const save = async () => {
    onChange({ step: 'saving', values, picked })
    try {
      onChange({ step: 'done', values, picked, result: await definition.save(values, picked) })
    } catch (err) {
      onChange({ step: 'review', values, picked, error: errorMessage(err, "Couldn't save that.") })
    }
  }

  const problem = current.error ?? loadError

  return (
    <section aria-label={title ?? 'Form'} className="space-y-3 rounded-xl border border-border p-3 text-sm">
      <h4 className="font-semibold">
        {step === 'pick' || step === 'fill' ? title : step === 'done' ? 'Done' : step === 'cancelled' ? 'Cancelled. Nothing was saved.' : `${title}: check before ${definition.confirm ? 'confirming' : 'saving'}`}
      </h4>
      {picked && step !== 'done' && step !== 'cancelled' && <p className="text-xs text-muted-foreground">{picked.label}</p>}

      {step === 'pick' && definition.record && (
        <>
          <RecordPicker source={definition.record} disabled={picking} onPick={pick} />
          {problem && <p role="alert" className="text-destructive">{problem}</p>}
          <Button type="button" size="sm" variant="ghost" onClick={cancel}>Cancel</Button>
        </>
      )}

      {step === 'fill' && (
        <form onSubmit={review} noValidate className="space-y-3">
          {fields.map(field => {
            const inputId = `${id}-${field.key}`
            const value = values[field.key]
            return (
              <div key={field.key} className="space-y-1">
                {field.type === 'checkbox' ? (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={value === true} onChange={e => set(field.key, e.target.checked)} />
                    {field.label}
                  </label>
                ) : (
                  <>
                    <Label htmlFor={inputId} className="text-xs text-muted-foreground">{field.label}{field.required && ' *'}</Label>
                    {field.type === 'select' ? (
                      <select id={inputId} className={control} value={String(value)} onChange={e => set(field.key, e.target.value)}>
                        <option value="">{field.required ? 'Choose…' : 'None'}</option>
                        {optionsOf(field).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <Textarea id={inputId} rows={2} value={String(value)} onChange={e => set(field.key, e.target.value)} />
                    ) : field.type === 'files' ? (
                      <>
                        <Input id={inputId} type="file" accept={field.accept} multiple={field.multiple}
                          onChange={e => set(field.key, Array.from(e.target.files ?? []))} />
                        {/* A file input forgets its choice when redrawn; the chosen names are kept here. */}
                        {!empty(value) && <p className="text-xs text-muted-foreground">Chosen: {shown(field, value, [])}</p>}
                      </>
                    ) : (
                      <Input id={inputId} type={field.type} min={field.type === 'number' ? 0 : undefined} step={field.type === 'number' ? 'any' : undefined}
                        value={String(value)} onChange={e => set(field.key, e.target.value)} />
                    )}
                    {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
                  </>
                )}
              </div>
            )
          })}
          {problem && <p role="alert" className="text-destructive">{problem}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm">Show summary</Button>
            {definition.record && <Button type="button" size="sm" variant="outline" onClick={back}>Pick another</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={cancel}>Cancel</Button>
          </div>
        </form>
      )}

      {(step === 'review' || step === 'saving') && (
        <>
          <dl className="divide-y divide-border">
            {changed.map(field => (
              <div key={field.key} className="flex justify-between gap-3 py-1">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="min-w-0 break-words text-right">
                  {editing && field.type !== 'files' && <span className="text-muted-foreground line-through">{shown(field, picked.before[field.key], optionsOf(field))}</span>}
                  {editing && field.type !== 'files' && <span aria-label="becomes"> → </span>}
                  {shown(field, values[field.key], optionsOf(field))}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            {fields.flatMap(f => (f.type === 'files' ? (values[f.key] as File[] | undefined) ?? [] : []))
              .filter(file => file.type.startsWith('image/'))
              .map(file => <Preview key={`${file.name}-${file.size}`} file={file} />)}
          </div>
          {definition.confirm && <p className="font-medium">{definition.confirm.warning}</p>}
          {problem && <p role="alert" className="text-destructive">{problem}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={definition.confirm?.destructive ? 'destructive' : 'default'} onClick={save} disabled={step === 'saving'}>
              {step === 'saving' ? 'Saving…' : definition.approveLabel}
            </Button>
            <Button size="sm" variant="outline" disabled={step === 'saving'} onClick={definition.confirm ? back : () => onChange({ step: 'fill', values, picked })}>
              {definition.confirm ? 'Pick another' : 'Change'}
            </Button>
            <Button size="sm" variant="ghost" disabled={step === 'saving'} onClick={cancel}>Cancel</Button>
          </div>
        </>
      )}

      {step === 'done' && current.result && (
        <>
          <p>{current.result.message}</p>
          <button type="button" onClick={() => onOpen(current.result!.route)} className="inline-flex items-center gap-1 rounded-sm font-semibold text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400">
            See it in Ebee <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  )
}
