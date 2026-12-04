export type Value = string | boolean | File[]
export type Values = Record<string, Value>

export interface Option { value: string; label: string }

export interface Field {
  key: string
  label: string
  type: 'text' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox' | 'files'
  required?: boolean
  /** Fixed choices, or read from Ebee when the form opens. */
  options?: Option[] | (() => Promise<Option[]>)
  /** The field is asked only when this says so. */
  when?: (values: Values) => boolean
  hint?: string
  initial?: () => Value
  accept?: string
  multiple?: boolean
}

/** The record a change is about, as it was when picked. */
export interface Picked { id: string; label: string; before: Values }

export interface FormDefinition {
  fields: Field[]
  /** Set where something that exists is changed: it is picked first. */
  record?: {
    noun: string
    /** Records matching what was typed; `label` should tell similar ones apart. */
    find: (query: string) => Promise<Option[]>
    /** The record as it is now, as form values. */
    load: (id: string) => Promise<Values>
  }
  /** Set where nothing is filled in: the record's details are shown with this warning, to confirm. */
  confirm?: { warning: string; destructive?: boolean }
  /** Anything the fields' own rules cannot say; a message stops the summary. `before` is set on an edit. */
  check?: (values: Values, before?: Values) => string | null
  /** Saves through the same service as the page, so the server's role and field checks apply. */
  save: (values: Values, picked?: Picked) => Promise<{ message: string; route: string }>
  approveLabel: string
}

/** Where a form has got to. Kept with the conversation, so closing the panel cannot make it save twice. */
export interface FormState {
  step: 'pick' | 'fill' | 'review' | 'saving' | 'done' | 'cancelled'
  values: Values
  picked?: Picked
  error?: string
  result?: { message: string; route: string }
}
