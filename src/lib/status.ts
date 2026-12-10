const SPECIAL: Record<string, string> = { PARTIALLY_PAID: 'Partial', COD: 'COD' }

/** A server status code in words: RETURN_EXCHANGE → "Return exchange". */
export const statusLabel = (code: string) =>
  SPECIAL[code] ?? code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ')
