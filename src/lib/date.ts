const date: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }

/** "Dec 10, 2026" */
export const formatDate = (value: string | number | Date) => new Intl.DateTimeFormat('en-US', date).format(new Date(value))

/** "Dec 10, 2026, 03:12 PM" */
export const formatDateTime = (value: string | number | Date) =>
  new Intl.DateTimeFormat('en-US', { ...date, hour: '2-digit', minute: '2-digit' }).format(new Date(value))

/** Today as a date input wants it, on this computer's clock: UTC is still yesterday until 5:30 am in Sri Lanka. */
export const today = () => {
  const d = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
