export const formatLkr = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export { formatDate, formatDateTime } from '@/lib/date'
