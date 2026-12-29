const date: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }

/** "Dec 10, 2026" */
export const formatDate = (value: string | number | Date) => new Intl.DateTimeFormat('en-US', date).format(new Date(value))

/** "Dec 10, 2026, 03:12 PM" */
export const formatDateTime = (value: string | number | Date) =>
  new Intl.DateTimeFormat('en-US', { ...date, hour: '2-digit', minute: '2-digit' }).format(new Date(value))

/** "9:19 AM" */
export const formatTime = (value: string | number | Date) =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(value))

/**
 * A day as date inputs and the server write it, on this computer's clock. Not toISOString(): that is
 * UTC, which in Sri Lanka is still yesterday until 5:30 am.
 */
export const isoDay = (d = new Date()) => {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** "5m ago", from a time in milliseconds. */
export function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}
