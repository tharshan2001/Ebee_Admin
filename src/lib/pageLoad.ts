import { create } from 'zustand'

/**
 * Which requests of the open page failed because the server had a problem. Pages show an empty list
 * or a zero when their data never came; with this the shared parts can say "couldn't load" instead.
 */
interface PageLoad {
  /** Address of the failed request, and the page that asked for it. */
  failed: Record<string, string>
  fail: (request: string, page: string) => void
  recover: (request: string) => void
}

export const usePageLoad = create<PageLoad>(set => ({
  failed: {},
  // Failures of pages already left are dropped here, so the list stays short.
  fail: (request, page) => set(s => ({
    failed: { ...Object.fromEntries(Object.entries(s.failed).filter(([, p]) => p === page)), [request]: page },
  })),
  recover: request => set(s => {
    if (!(request in s.failed)) return s
    const failed = { ...s.failed }
    delete failed[request]
    return { failed }
  }),
}))

/** Requests of the frame around the page, which say nothing about the page itself. */
const FRAME = /^\/?(auth|notifications|profile|assistant)\b/

/** The name a request is remembered by: its address without the filters. */
export const requestName = (url = '') => url.split('?')[0]

export const isPageRequest = (url = '', method = 'get') => method.toLowerCase() === 'get' && !FRAME.test(url)

/** True when the server or the connection failed, rather than the record being missing or refused. */
export const isServerFailure = (error: unknown) => {
  const e = error as { code?: string; response?: { status?: number }; isAxiosError?: boolean }
  if (e?.code === 'ERR_CANCELED') return false
  if (e?.response) return (e.response.status ?? 0) >= 500
  return !!e?.isAxiosError
}

/** Whether something on the open page could not be loaded. */
export function usePageFailed() {
  // The dashboard names what it could not load by itself.
  return usePageLoad(s => window.location.pathname !== '/' && Object.values(s.failed).includes(window.location.pathname))
}
