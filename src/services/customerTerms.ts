import { errorMessage } from '@/components/assistant/errorMessage'
import { customerService } from './customerService'
import { pricingService } from './pricingService'

/** The two parts of a customer that have their own endpoints. Leave one out to keep it as it is. */
export interface CustomerTerms {
  creditLimit?: number
  /** null takes the customer out of their price group. */
  priceGroupId?: string | null
}

/**
 * Saves them after the customer itself. The customer is saved by then, so a failure is returned as a sentence
 * to show, rather than thrown: nothing should invite creating the same customer again.
 */
export async function saveCustomerTerms(customerId: string, terms: CustomerTerms): Promise<string> {
  const failed: string[] = []
  if (terms.creditLimit !== undefined) {
    try { await customerService.updateCreditLimit(customerId, terms.creditLimit) }
    catch (err) { failed.push(`The credit limit was not set: ${errorMessage(err, 'set it on the customer page')}.`) }
  }
  if (terms.priceGroupId !== undefined) {
    try { await pricingService.setCustomerGroup(customerId, terms.priceGroupId) }
    catch (err) { failed.push(`The price group was not set: ${errorMessage(err, 'set it on the customer page')}.`) }
  }
  return failed.join(' ')
}
