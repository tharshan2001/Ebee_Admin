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

export interface FormDefinition {
  fields: Field[]
  /** Anything the fields' own rules cannot say; a message stops the summary. */
  check?: (values: Values) => string | null
  /** Saves through the same service as the page, so the server's role and field checks apply. */
  save: (values: Values) => Promise<{ message: string; route: string }>
  approveLabel: string
}

/** Where a form has got to. Kept with the conversation, so closing the panel cannot make it save twice. */
export interface FormState {
  step: 'fill' | 'review' | 'saving' | 'done' | 'cancelled'
  values: Values
  error?: string
  result?: { message: string; route: string }
}
