import type { ExpenseResponse, ExpenseStatus } from '@/services/expenseService'

export const money = (n: number) => `${n < 0 ? '−' : ''}LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const day = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))
export const statusVariant = (status: ExpenseStatus) =>
  (({ PENDING: 'warning', APPROVED: 'success', REJECTED: 'error', CANCELLED: 'neutral' }) as const)[status]
export const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
/** A discount that no longer counts at all: undone, or its goods all came back. */
export const isUndone = (e: ExpenseResponse) => e.category === 'DISCOUNT' && !e.correctsId && (e.discountLeft ?? e.amount) <= 0
