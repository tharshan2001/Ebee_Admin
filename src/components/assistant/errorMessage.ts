/** The server's wording when it sent one; it is written for the user. */
export function errorMessage(err: unknown, fallback: string): string {
  let data = (err as { response?: { data?: unknown } }).response?.data
  // A streamed request reads its body as text, errors included.
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return fallback }
  }
  return (data as { message?: string } | undefined)?.message || fallback
}
