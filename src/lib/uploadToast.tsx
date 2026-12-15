import { toast as sonner } from 'sonner'
import { UploadToast, type UploadState } from '@/components/ui/upload-toast'

/** Files under this size upload too quickly for a progress card to be worth showing. */
const MIN_BYTES = 1024 * 1024

interface Progress { loaded: number; total?: number }

/**
 * A progress card for one file upload. Pass `onProgress` to axios `onUploadProgress`, then call
 * `dismiss()` when the request settles and show the result with the usual toast.
 */
export function trackUpload(file: File) {
  if (file.size < MIN_BYTES) return { onProgress: (_event: Progress) => {}, dismiss: () => {} }

  const show = (state: UploadState, id?: string | number) =>
    // sonner overwrites the id it returns when `id: undefined` is passed, so only pass one that exists.
    sonner.custom(() => <UploadToast name={file.name} size={file.size} state={state} />, id === undefined ? { duration: Infinity } : { id, duration: Infinity })
  const id = show({ status: 'uploading', percent: 0 })

  return {
    onProgress: (event: Progress) => {
      if (!event.total) return
      // Once every byte is sent the server may still be working on it.
      show(event.loaded >= event.total
        ? { status: 'processing' }
        : { status: 'uploading', percent: Math.round((event.loaded / event.total) * 100) }, id)
    },
    dismiss: () => { sonner.dismiss(id) },
  }
}
