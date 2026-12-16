import { useState } from 'react'
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import api from '@/services/api'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { downloadBlob } from '@/lib/download'
import { toast } from '@/lib/toast'

type Params = Record<string, string | number | boolean | null | undefined>

/** The file name the server chose (Content-Disposition), or a fallback. */
function fileNameOf(header: string | undefined, fallback: string) {
  const match = header?.match(/filename="?([^";]+)"?/i)
  return match ? match[1] : fallback
}

/** A failed download answers with a JSON body; read the reason out of the blob. */
async function reasonOf(err: unknown) {
  const data = (err as { response?: { data?: unknown } }).response?.data
  if (data instanceof Blob) {
    try { return (JSON.parse(await data.text()) as { message?: string }).message } catch { return undefined }
  }
  return (data as { message?: string } | undefined)?.message
}

/**
 * One Download button that offers Excel or CSV of what this page lists. {@code path} is the export under /api/exports;
 * {@code params} are the page's filters, so the file matches what is on screen.
 */
export function DownloadButtons({ path, params, className }: { path: string; params?: Params; className?: string }) {
  const [busy, setBusy] = useState<'csv' | 'xlsx' | null>(null)

  const run = async (format: 'csv' | 'xlsx') => {
    if (busy) return
    setBusy(format)
    try {
      const all: Params = { ...params, format }
      const clean = Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined && v !== null && v !== ''))
      const res = await api.get(`/exports/${path}`, { params: clean, responseType: 'blob' })
      const name = fileNameOf(res.headers['content-disposition'] as string | undefined, `${path}.${format}`)
      downloadBlob(res.data as Blob, name)
      toast.success('Downloaded', { description: name })
    } catch (err) {
      toast.error((await reasonOf(err)) || "Couldn't create the file")
    } finally {
      setBusy(null)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={busy !== null}
        aria-label="Download"
        className={`inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none ${busy ? 'text-muted-foreground' : ''} ${className ?? ''}`}
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Download className="size-3.5 text-muted-foreground" aria-hidden="true" />}
        {busy ? 'Preparing…' : 'Download'}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={() => run('xlsx')} data-testid={`download-${path}-xlsx`} className="items-start gap-2.5">
          <FileSpreadsheet className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
          <span>Excel<span className="block text-xs text-muted-foreground">Opens in Excel or Sheets</span></span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => run('csv')} data-testid={`download-${path}-csv`} className="items-start gap-2.5">
          <FileText className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
          <span>CSV<span className="block text-xs text-muted-foreground">Plain text, for other tools</span></span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
