import { FileIcon } from 'lucide-react'
import { Progress } from '@/components/ui/progress'

export type UploadState = { status: 'uploading'; percent: number } | { status: 'processing' }

function sizeLabel(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** The card shown while a file uploads: name, size, state and a progress bar. */
export function UploadToast({ name, size, state }: { name: string; size: number; state: UploadState }) {
  const label = state.status === 'uploading' ? `Uploading… ${state.percent}%` : 'Processing…'
  return (
    <div className="flex w-[350px] flex-col gap-3 rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-lg">
      <div className="flex items-center gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <FileIcon className="size-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{sizeLabel(size)} · {label}</p>
        </div>
      </div>
      <Progress value={state.status === 'uploading' ? state.percent : null} aria-label={label} />
    </div>
  )
}
