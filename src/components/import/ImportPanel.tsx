import { useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'
import { Download, Upload, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { importService, IMPORT_TYPES, type ImportJob, type ImportResult, type ImportType } from '@/services/importService'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const STATUS_VARIANT = { VALID: 'success', APPLIED: 'success', INVALID: 'warning', FAILED: 'destructive' } as const

interface Props { types: ImportType[]; onImported: () => void }

/** CSV / Excel import: check the file (dry run), then import. Any error blocks the whole file. */
export function ImportPanel({ types, onImported }: Props) {
  const [type, setType] = useState<ImportType>(types[0])
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'check' | 'apply' | null>(null)
  const [history, setHistory] = useState<ImportJob[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    importService.history().then(p => { if (!cancelled) setHistory(p.content) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const run = async (dryRun: boolean) => {
    if (!file) { toast.error('Choose a .csv or .xlsx file'); return }
    setBusy(dryRun ? 'check' : 'apply')
    try {
      const r = await importService.upload(type, file, dryRun)
      setResult(r)
      if (!dryRun && r.status === 'APPLIED') {
        toast.success(`Imported: ${r.created} created, ${r.updated} updated`)
        onImported()
      }
      setHistory((await importService.history()).content)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't read the file"))
    } finally {
      setBusy(null)
    }
  }

  const info = IMPORT_TYPES[type]
  // History entries are named like the backend enum: OPENING_STOCK.
  const recent = history.filter(j => types.some(t => t.toUpperCase().replace('-', '_') === j.importType)).slice(0, 5)
  const canApply = result?.dryRun && result.status === 'VALID'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        {types.length > 1 ? (
          <div className="flex items-center gap-2">
            <Label htmlFor="import-type" className="text-xs text-muted-foreground">What</Label>
            <select id="import-type" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={type} data-testid="import-type"
              onChange={e => { setType(e.target.value as ImportType); setResult(null) }}>
              {types.map(t => <option key={t} value={t}>{IMPORT_TYPES[t].label}</option>)}
            </select>
          </div>
        ) : <p className="text-xs text-muted-foreground">Start from the template, then upload it here.</p>}
        <Button size="sm" variant="ghost" onClick={() => importService.downloadTemplate(type).catch(err => toast.error(errorMessage(err, "Couldn't download the template")))}>
          <Download className="h-3.5 w-3.5 mr-1" /> Download template
        </Button>
      </div>

      <input ref={fileRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={e => { setFile(e.target.files?.[0] ?? null); setResult(null) }} />
      <button type="button" onClick={() => fileRef.current?.click()}
        className="flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-border py-6 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Upload className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <span className="font-medium">{file ? file.name : 'Choose a file'}</span>
        <span className="text-xs text-muted-foreground">{file ? 'Click to choose another' : '.csv or .xlsx'}</span>
      </button>

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none font-medium text-foreground">Columns and rules</summary>
        <div className="mt-1.5 space-y-1">
          <p><span className="font-medium text-foreground">Required:</span> {info.required.join(', ')}</p>
          <p><span className="font-medium text-foreground">Optional:</span> {info.optional.join(', ')}</p>
          <p>{info.help}</p>
        </div>
      </details>

          {result && (
            <div className="rounded-lg border border-border p-3 space-y-2" data-testid="import-result">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={STATUS_VARIANT[result.status]}>{result.dryRun ? `Check: ${result.status}` : result.status}</Badge>
                <span>{result.totalRows} rows · {result.created} {result.dryRun ? 'would be new' : 'new'} · {result.updated} {result.dryRun ? 'would be updated' : 'updated'} · {result.skipped} skipped · {result.errorCount} errors</span>
              </div>
              {result.ignoredColumns.length > 0 && <p className="text-xs text-muted-foreground">Ignored columns: {result.ignoredColumns.join(', ')}</p>}
              {!!result.notices?.length && (
                <div className="space-y-1" data-testid="import-notices">
                  <p className="text-xs font-medium">{result.dryRun ? 'Before you import' : 'Notes on this import'}</p>
                  <div className="max-h-56 overflow-y-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead className="w-16">Row</TableHead><TableHead className="w-40">Column</TableHead><TableHead>What happens</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {result.notices.map((n, i) => (
                          <TableRow key={i}><TableCell className="tabular-nums">{n.row}</TableCell><TableCell className="font-mono text-xs">{n.column ?? '—'}</TableCell><TableCell className="text-sm">{n.message}</TableCell></TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
              {result.errors.length > 0 && (
                <Table>
                  <TableHeader><TableRow><TableHead className="w-16">Row</TableHead><TableHead className="w-40">Column</TableHead><TableHead>Problem</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {result.errors.map((e, i) => (
                      <TableRow key={i}><TableCell className="tabular-nums">{e.row}</TableCell><TableCell className="font-mono text-xs">{e.column ?? '—'}</TableCell><TableCell className="text-sm">{e.message}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}

      {recent.length > 0 && (
        <details>
          <summary className="cursor-pointer select-none text-xs font-medium">Recent imports</summary>
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>What</TableHead><TableHead>File</TableHead><TableHead>Result</TableHead><TableHead className="text-right">Rows</TableHead></TableRow></TableHeader>
            <TableBody>
              {recent.map(j => (
                <TableRow key={j.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(j.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="text-xs">{j.importType}{j.dryRun ? ' (check)' : ''}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{j.fileName ?? '—'}</TableCell>
                  <TableCell><Badge variant={STATUS_VARIANT[j.status]}>{j.status}</Badge></TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{j.totalRows} ({j.createdCount} new, {j.updatedCount} upd, {j.errorCount} err)</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </details>
      )}

      <div className="flex justify-end gap-2 border-t border-border pt-3">
        <Button size="sm" variant="outline" onClick={() => run(true)} disabled={!file || !!busy}>{busy === 'check' && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Check file</Button>
        <Button size="sm" onClick={() => run(false)} disabled={!canApply || !!busy} data-testid="import-apply">{busy === 'apply' && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Import</Button>
      </div>
    </div>
  )
}
