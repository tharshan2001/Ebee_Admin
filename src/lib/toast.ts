import { toast as sonnerToast } from 'sonner'

function autoStyle(msg: string) {
  const len = msg.trim().length
  const width = Math.min(560, Math.max(320, 280 + len * 3))
  return { style: { width: `${width}px` } as const }
}

export const toast = {
  /** Errors stay longer than the default 4 seconds and can be closed. */
  error: (message: string, options?: Parameters<typeof sonnerToast.error>[1]) =>
    sonnerToast.error(message, { ...autoStyle(message), duration: 8000, closeButton: true, ...options }),
  success: (message: string, options?: Parameters<typeof sonnerToast.success>[1]) =>
    sonnerToast.success(message, { ...autoStyle(message), ...options }),
  warning: (message: string, options?: Parameters<typeof sonnerToast.warning>[1]) =>
    sonnerToast.warning(message, { ...autoStyle(message), duration: 8000, closeButton: true, ...options }),
  info: (message: string, options?: Parameters<typeof sonnerToast.info>[1]) =>
    sonnerToast.info(message, { ...autoStyle(message), ...options }),
  loading: (message: string, options?: Parameters<typeof sonnerToast.loading>[1]) =>
    sonnerToast.loading(message, { ...autoStyle(message), ...options }),
  dismiss: (id?: number | string) => sonnerToast.dismiss(id),
  promise: sonnerToast.promise,
}
