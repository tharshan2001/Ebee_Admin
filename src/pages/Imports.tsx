import { useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'
import { Download, Upload, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { importService, IMPORT_TYPES, type ImportJob, type ImportResult, type ImportType } from '@/services/importService'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const STATUS_VARIANT = { VALID: 'success', APPLIED: 'success', INVALID: 'warning', FAILED: 'destructive' } as const

/** CSV / Excel import: pick a type, check the file (dry run), then import. Any error blocks the whole file. */
export default function Imports() {
  const [type, setType] = useState<ImportType>('products')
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
      if (!dryRun && r.status === 'APPLIED') toast.success(`Imported: ${r.created} created, ${r.updated} updated`)
      setHistory((await importService.history()).content)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't read the file"))
    } finally {
      setBusy(null)
    }
  }

  const info = IMPORT_TYPES[type]
  const canApply = result?.dryRun && result.status === 'VALID'

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Import from CSV or Excel</CardTitle>
          <p className="text-xs text-muted-foreground">Check the file first; nothing is written until you import, and any error stops the whole file.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">What</Label>
              <select className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={type} data-testid="import-type"
                onChange={e => { setType(e.target.value as ImportType); setResult(null) }}>
                {(Object.keys(IMPORT_TYPES) as ImportType[]).map(t => <option key={t} value={t}>{IMPORT_TYPES[t].label}</option>)}
              </select>
            </div>
            <Button size="sm" variant="outline" onClick={() => importService.downloadTemplate(type).catch(err => toast.error(errorMessage(err, "Couldn't download the template")))}>
              <Download className="h-3.5 w-3.5 mr-1" /> Template
            </Button>
            <input ref={fileRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={e => { setFile(e.target.files?.[0] ?? null); setResult(null) }} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5 mr-1" /> {file ? file.name : 'Choose file'}</Button>
            <Button size="sm" onClick={() => run(true)} disabled={!file || !!busy}>{busy === 'check' && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Check file</Button>
            <Button size="sm" onClick={() => run(false)} disabled={!canApply || !!busy} data-testid="import-apply">{busy === 'apply' && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Import</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Required:</span> {info.required.join(', ')}. <span className="font-medium text-foreground">Optional:</span> {info.optional.join(', ')}. {info.help}
          </p>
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Import history</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>What</TableHead><TableHead>File</TableHead><TableHead>Result</TableHead><TableHead className="text-right">Rows</TableHead></TableRow></TableHeader>
            <TableBody>
              {history.map(j => (
                <TableRow key={j.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(j.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="text-xs">{j.importType}{j.dryRun ? ' (check)' : ''}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{j.fileName ?? '—'}</TableCell>
                  <TableCell><Badge variant={STATUS_VARIANT[j.status]}>{j.status}</Badge></TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{j.totalRows} ({j.createdCount} new, {j.updatedCount} upd, {j.errorCount} err)</TableCell>
                </TableRow>
              ))}
              {history.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No imports yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
