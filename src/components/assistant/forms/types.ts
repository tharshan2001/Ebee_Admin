export interface Option { value: string; label: string }
/** A record picked by searching; `data` carries whatever saving needs besides the id. */
export interface Found extends Option { data?: unknown }

export type Value = string | boolean | File[] | Found | Found[] | Values[]
export interface Values { [key: string]: Value }

export interface Field {
  key: string
  label: string
  type: 'text' | 'number' | 'date' | 'time' | 'textarea' | 'select' | 'checkbox' | 'files' | 'search' | 'lines' | 'multi'
  /** For `search`: what is searched for, and the records matching what was typed. */
  find?: (query: string) => Promise<Found[]>
  /** For `lines`: what each line asks, and the name of one line. */
  columns?: Field[]
  line?: string
  required?: boolean
  /** Fixed choices, or read from Ebee when the form opens. */
  options?: Option[] | (() => Promise<Option[]>)
  /** The field is asked only when this says so. */
  when?: (values: Values) => boolean
  hint?: string
  /** For `multi`: said when there is nothing to tick. */
  none?: string
  initial?: () => Value
  accept?: string
  multiple?: boolean
}

/** One record, read for showing: label and value pairs, and where it lives in Ebee. */
export interface Details { title: string; rows: [string, string][]; route: string }

/** Something that can be looked up and shown. */
export interface View { noun: string; find: (query: string) => Promise<Found[]>; load: (id: string) => Promise<Details> }

/** What saving came to; `made` lets a later form offer the new record. */
export interface Result { message: string; route: string; made?: Found }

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
    /** A form whose newly made record is offered first, such as the trip just created. */
    recent?: string
  }
  /** Set where nothing is filled in: the record's details are shown with this warning, to confirm. */
  confirm?: { warning: string; destructive?: boolean }
  /** Anything the fields' own rules cannot say; a message stops the summary. `before` is set on an edit. */
  check?: (values: Values, before?: Values) => string | null
  /** Saves through the same service as the page, so the server's role and field checks apply. */
  save: (values: Values, picked?: Picked) => Promise<Result>
  approveLabel: string
  /** Said with the summary: what saving will set off. */
  note?: string
  /** Something worked out for the summary, such as an expected total. */
  estimate?: (values: Values) => Promise<string>
}

/** Where a form has got to. Kept with the conversation, so closing the panel cannot make it save twice. */
export interface FormState {
  step: 'pick' | 'fill' | 'review' | 'saving' | 'done' | 'cancelled' | 'view'
  /** A record being shown, for a view. */
  details?: Details
  values: Values
  picked?: Picked
  error?: string
  result?: Result
}
