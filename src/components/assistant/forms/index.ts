import { CHANGE_FORMS } from './changes'
import { CREATE_FORMS } from './definitions'
import type { FormDefinition } from './types'

/** Every form Mr. Buzz can name. */
export const FORMS: Record<string, FormDefinition> = { ...CREATE_FORMS, ...CHANGE_FORMS }
