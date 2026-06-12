import { toast as sonnerToast } from 'sonner'

function autoStyle(msg: string) {
  const len = msg.length
  if (len > 120) return { style: { width: '560px' } as const }
  if (len > 80) return { style: { width: '480px' } as const }
  if (len > 40) return { style: { width: '420px' } as const }
  return {}
}

export const toast = {
  error: (message: string, options?: Parameters<typeof sonnerToast.error>[1]) =>
    sonnerToast.error(message, { ...autoStyle(message), ...options }),
  success: (message: string, options?: Parameters<typeof sonnerToast.success>[1]) =>
    sonnerToast.success(message, { ...autoStyle(message), ...options }),
  warning: (message: string, options?: Parameters<typeof sonnerToast.warning>[1]) =>
    sonnerToast.warning(message, { ...autoStyle(message), ...options }),
  info: (message: string, options?: Parameters<typeof sonnerToast.info>[1]) =>
    sonnerToast.info(message, { ...autoStyle(message), ...options }),
  loading: (message: string, options?: Parameters<typeof sonnerToast.loading>[1]) =>
    sonnerToast.loading(message, { ...autoStyle(message), ...options }),
  dismiss: (id?: number | string) => sonnerToast.dismiss(id),
  promise: sonnerToast.promise,
}
