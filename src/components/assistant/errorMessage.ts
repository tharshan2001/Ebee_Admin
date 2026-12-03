/** The server's wording when it sent one; it is written for the user. */
export function errorMessage(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
}
