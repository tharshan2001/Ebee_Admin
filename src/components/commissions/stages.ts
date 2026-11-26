import type { CommissionResponse, CommissionStatus } from '@/services/commissionService'

export const HOLD_DAYS = 10
export const releaseDate = (c: CommissionResponse) => c.approvedAt ? new Date(new Date(c.approvedAt).getTime() + HOLD_DAYS * 86_400_000) : null

/** The stages a commission moves through, in order. The first three change by themselves. */
export interface Stage { key: string; status: CommissionStatus; label: string; hint: string }
export const STAGES: Stage[] = [
  { key: 'waiting', status: 'CALCULATED', label: 'Waiting for delivery', hint: 'Counted when the order was placed. Approved automatically when the order is delivered.' },
  { key: 'hold', status: 'APPROVED', label: 'On hold', hint: `Delivered. Held ${HOLD_DAYS} days in case the order is returned, then ready to pay (moved over nightly).` },
  { key: 'ready', status: 'PROCESSING', label: 'Ready to pay', hint: 'Past the hold. Pick the ones you are paying now; each is recorded as money out of the account set for commission payouts (Bank & Cash).' },
  { key: 'paid', status: 'PAID', label: 'Paid', hint: 'Paid to the agent. Put them on a payout statement to send the agent a PDF.' },
]

