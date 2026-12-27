import { usePageFailed } from '@/lib/pageLoad'

/** Shows a dash for a zero on a page that couldn't load everything: the real figure isn't known. */
export function useKnownValue() {
  const failed = usePageFailed()
  return (value: string | number) => (failed && Number(String(value).replace(/[^\d]/g, '') || 0) === 0 ? '—' : value)
}
