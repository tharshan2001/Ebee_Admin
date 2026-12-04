import { CHANGE_FORMS } from './changes'
import { PEOPLE_FORMS } from './people'
import { STOCK_FORMS } from './stock'
import { TRADE_FORMS } from './trade'
import { CREATE_FORMS } from './definitions'
import type { FormDefinition } from './types'

/** Every form Mr. Buzz can name. */
export const FORMS: Record<string, FormDefinition> = { ...CREATE_FORMS, ...CHANGE_FORMS, ...PEOPLE_FORMS, ...STOCK_FORMS, ...TRADE_FORMS }
