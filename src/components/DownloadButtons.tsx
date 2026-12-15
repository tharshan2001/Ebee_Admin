import { useState } from 'react'
import { Download } from 'lucide-react'
import api from '@/services/api'
import { Button } from '@/components/ui/button'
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
 * Download what this page lists as CSV or Excel. {@code path} is the export under /api/exports;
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
    <div className={`flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 ${className ?? ''}`} role="group" aria-label="Download">
      <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" disabled={busy !== null} onClick={() => run('csv')} data-testid={`download-${path}-csv`}>
        {busy === 'csv' ? 'Preparing…' : 'CSV'}
      </Button>
      <span className="h-4 w-px bg-border" aria-hidden="true" />
      <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" disabled={busy !== null} onClick={() => run('xlsx')} data-testid={`download-${path}-xlsx`}>
        {busy === 'xlsx' ? 'Preparing…' : 'Excel'}
      </Button>
    </div>
  )
}
