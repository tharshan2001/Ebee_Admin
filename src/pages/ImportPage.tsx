import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, Download, Loader2, Upload } from 'lucide-react'
import { IMPORT_PAGES } from '@/components/import/importPaths'
import { downloadProblemRows, reviewRows } from '@/components/import/importReport'
import { ImportRowsTable } from '@/components/import/ImportRowsTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { TaskProgress, type TaskItem } from '@/components/ui/task-progress'
import { DataTable } from '@/components/ui/data-table'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { importService, IMPORT_TYPES, type ImportJob, type ImportResult, type ImportType } from '@/services/importService'
import { formatDateTime } from '@/lib/date'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const STATUS = { RUNNING: ['secondary', 'Working'], VALID: ['success', 'Checked'], APPLIED: ['success', 'Imported'], INVALID: ['warning', 'Had problems'], FAILED: ['destructive', 'Failed'] } as const
const rowsText = (n: number) => `${n} ${n === 1 ? 'row' : 'rows'}`

/** One section's import: choose a file, review every row, import the good ones. */
export default function ImportPage({ type }: { type: ImportType }) {
  const navigate = useNavigate()
  const info = IMPORT_TYPES[type]
  const { backTo, backLabel } = IMPORT_PAGES[type]
  const [file, setFile] = useState<File | null>(null)
  const [check, setCheck] = useState<ImportResult | null>(null)
  const [done, setDone] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'check' | 'apply' | null>(null)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const onProgress = (done: number, total: number) => setProgress({ done, total })
  const [history, setHistory] = useState<ImportJob[]>([])
  const [tasks, setTasks] = useState<{ title: string; list: TaskItem[] } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    importService.history().then(p => { if (!cancelled) setHistory(p.content) }).catch(() => {})
    return () => { cancelled = true }
  }, [done])

  /**
   * Runs one upload and shows it as three tasks: send the file, process its rows (the server
   * reports how many it has done), then wrap up. Resolves with the result; on failure the
   * running task turns red and the dialog stays until it is closed.
   */
  const runWithTasks = async (stage: 'check' | 'apply', picked: File, request: (
    onUpload: (e: { loaded: number; total?: number }) => void,
    onRows: (done: number, total: number) => void,
  ) => Promise<ImportResult>): Promise<ImportResult> => {
    let active = 'upload'
    const set = (id: string, patch: Partial<TaskItem>) =>
      setTasks(t => t && { ...t, list: t.list.map(x => (x.id === id ? { ...x, ...patch } : x)) })
    setTasks({
      title: `${stage === 'check' ? 'Checking' : 'Importing'} ${picked.name}`,
      list: [
        { id: 'upload', label: 'Upload the file', status: 'active', progress: 0 },
        { id: 'rows', label: stage === 'check' ? 'Check every row' : 'Save the rows', status: 'pending' },
        { id: 'wrap', label: stage === 'check' ? 'Prepare your review' : 'Add to import history', status: 'pending' },
      ],
    })
    const startRows = () => { if (active === 'upload') { active = 'rows'; set('upload', { status: 'done', progress: 100 }); set('rows', { status: 'active' }) } }
    try {
      const result = await request(
        e => {
          if (!e.total) return
          if (e.loaded >= e.total) startRows()
          else set('upload', { progress: Math.round((e.loaded / e.total) * 100) })
        },
        (done, total) => {
          startRows()
          if (total > 0) set('rows', { label: `${stage === 'check' ? 'Check' : 'Save'} ${rowsText(total)}`, progress: Math.round((done / total) * 100) })
        },
      )
      startRows()
      active = 'wrap'
      set('rows', { status: 'done' })
      set('wrap', { status: 'active' })
      await new Promise(resolve => setTimeout(resolve, 350))
      set('wrap', { status: 'done' })
      await new Promise(resolve => setTimeout(resolve, 600))
      setTasks(null)
      return result
    } catch (err) {
      set(active, { status: 'error', error: errorMessage(err, stage === 'check' ? "Couldn't read the file. Use a .csv or .xlsx file." : "Couldn't import the file") })
      throw err
    }
  }

  const clear = () => {
    setFile(null)
    setCheck(null)
    setDone(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  // Choosing a file checks it straight away; nothing is saved.
  const choose = async (picked: File | undefined) => {
    if (!picked) return
    clear()
    setFile(picked)
    setBusy('check')
    try {
      setCheck(await runWithTasks('check', picked, (onUpload, onRows) => importService.upload(type, picked, true, false, onUpload, (d, t) => { onProgress(d, t); onRows(d, t) })))
    } catch {
      setFile(null)
    } finally {
      setBusy(null)
      setProgress(null)
    }
  }

  const apply = async () => {
    if (!file) return
    setBusy('apply')
    try {
      setDone(await runWithTasks('apply', file, (onUpload, onRows) => importService.upload(type, file, false, true, onUpload, (d, t) => { onProgress(d, t); onRows(d, t) })))
    } catch {
      // The dialog shows what failed.
    } finally {
      setBusy(null)
      setProgress(null)
    }
  }

  const rows = check ? reviewRows(check) : []
  const bad = check?.invalidRows ?? 0
  const good = check ? check.totalRows - bad : 0
  // Row 1 is the header: these stop the whole file (missing column, no data).
  const fileProblems = check?.errors.filter(e => !check.rows?.some(r => r.row === e.row)) ?? []
  const blocked = !!check && fileProblems.length > 0
  const problemRows = rows.filter(r => r.state === 'problem')
  const recent = history.filter(j => j.importType === type.toUpperCase().replace('-', '_') && !j.dryRun).slice(0, 5)

  const downloadButton = problemRows.length > 0 && check && file && (
    <Button variant="outline" size="sm" onClick={() => downloadProblemRows(check.columns ?? [], rows, file.name)} data-testid="import-download-problems">
      <Download className="h-3.5 w-3.5" /> Download {rowsText(problemRows.length)} to fix
    </Button>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate(backTo)}><ArrowLeft className="h-4 w-4" /> {backLabel}</Button>
        <Button variant="outline" size="sm" onClick={() => importService.downloadTemplate(type).catch(err => toast.error(errorMessage(err, "Couldn't download the template")))}>
          <Download className="h-3.5 w-3.5" /> Download template
        </Button>
      </div>

      <Dialog open={tasks !== null} onOpenChange={open => { if (!open && !busy) setTasks(null) }}>
        <DialogContent showCloseButton={false} className="max-w-sm gap-3 rounded-2xl p-3">
          <DialogTitle className="sr-only">{tasks?.title}</DialogTitle>
          {tasks && <TaskProgress tasks={tasks.list} title={tasks.title} className="border-0 p-0" />}
          {tasks?.list.some(t => t.status === 'error') && (
            <Button variant="outline" size="sm" className="self-end" onClick={() => setTasks(null)}>Close</Button>
          )}
        </DialogContent>
      </Dialog>

      <input ref={inputRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={e => choose(e.target.files?.[0])} />

      {!check && (
        <>
          <button type="button" disabled={!!busy} aria-busy={busy === 'check'} onClick={() => inputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]) }}
            className={cn('flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-card py-12 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', dragging && 'border-primary bg-muted')}>
            {busy === 'check'
              ? <><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /><span className="font-medium" role="status" aria-live="polite">
                  Checking {file?.name}…{progress && progress.total > 0 ? ` ${progress.done} of ${progress.total} rows` : ''}
                </span></>
              : <><Upload className="h-6 w-6 text-muted-foreground" aria-hidden="true" /><span className="font-medium">Drop your file here, or click to choose</span>
                <span className="text-xs text-muted-foreground">.csv or .xlsx, up to 20,000 rows. In Numbers, use File → Export To → CSV. You review it before anything is saved.</span></>}
          </button>

          <div className="space-y-1.5 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
            <p className="text-sm font-semibold text-foreground">What goes in the file</p>
            <p><span className="font-medium text-foreground">Required columns:</span> {info.required.join(', ')}</p>
            <p><span className="font-medium text-foreground">Optional columns:</span> {info.optional.join(', ')}</p>
            <p>{info.help}</p>
          </div>

          {recent.length > 0 && (
            <div className="rounded-xl border border-border bg-card">
              <p className="border-b border-border px-4 py-3 text-sm font-semibold">Recent imports</p>
              <DataTable
            rows={recent}
            getRowKey={(j) => j.id}
            columns={[
              { id: 'when', header: 'When', className: 'whitespace-nowrap text-xs',
                cell: (j) => (
                  <>
                    {formatDateTime(j.createdAt)}
                  </>
                ) },
              { id: 'file', header: 'File', className: 'text-xs text-muted-foreground',
                cell: (j) => (
                  <>
                    {j.fileName ?? '—'}
                  </>
                ) },
              { id: 'result', header: 'Result',
                cell: (j) => (
                  <>
                    <Badge variant={STATUS[j.status][0]}>{STATUS[j.status][1]}</Badge>
                  </>
                ) },
              { id: 'added', header: 'Added', align: 'right', className: 'tabular-nums',
                cell: (j) => (
                  <>
                    {j.createdCount}
                  </>
                ) },
              { id: 'updated', header: 'Updated', align: 'right', className: 'tabular-nums',
                cell: (j) => (
                  <>
                    {j.updatedCount}
                  </>
                ) },
            ]}
          />
            </div>
          )}
        </>
      )}

      {done && (
        <div className={cn('flex flex-wrap items-center gap-3 rounded-xl border p-4', done.status === 'APPLIED' ? 'border-border bg-card' : 'border-destructive bg-destructive/5')} role="status" data-testid="import-done">
          {done.status === 'APPLIED' ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <AlertCircle className="h-5 w-5 text-destructive" />}
          <div className="mr-auto">
            <p className="text-sm font-semibold">
              {done.status === 'APPLIED' ? `Imported ${rowsText(done.totalRows - (done.invalidRows ?? 0))}` : 'Nothing was imported'}
            </p>
            <p className="text-xs text-muted-foreground">
              {done.status === 'APPLIED'
                ? `${done.created} added, ${done.updated} updated${done.invalidRows ? `. ${rowsText(done.invalidRows)} with problems left out: download, fix and upload them.` : '.'}`
                : done.errors.find(e => e.row === 0)?.message ?? 'The file changed since it was checked. Choose it again.'}
            </p>
          </div>
          {downloadButton}
          <Button variant="outline" size="sm" onClick={clear}>Import another file</Button>
          <Button size="sm" onClick={() => navigate(backTo)}>Back to {backLabel}</Button>
        </div>
      )}

      {check && !done && blocked && (
        <div className="space-y-3 rounded-xl border border-destructive bg-destructive/5 p-4" role="alert" data-testid="import-blocked">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <p className="text-sm font-semibold">{file?.name} can’t be imported</p>
          </div>
          <ul className="list-disc pl-8 text-sm">
            {fileProblems.map((e, i) => <li key={i}>{e.column ? `Column “${e.column}” is missing` : `${e.message[0].toUpperCase()}${e.message.slice(1)}`}</li>)}
          </ul>
          <p className="text-xs text-muted-foreground">Download the template, copy your data under its headings, and upload it again.</p>
          <Button size="sm" onClick={clear}>Remove file and try again</Button>
        </div>
      )}

      {check && !done && !blocked && (
        <>
          <div className="grid grid-cols-4 gap-3 rounded-xl border border-border bg-card p-4">
            {[['Rows in file', check.totalRows], ['Will be added', check.created], ['Will be updated', check.updated], ['With problems', bad]].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className={cn('text-lg font-semibold tabular-nums', label === 'With problems' && bad > 0 && 'text-destructive')}>{value}</p>
              </div>
            ))}
          </div>
          {!!check.sampleRows && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-50 p-3 text-sm text-amber-900" role="alert" data-testid="import-sample-warning">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                <span className="font-semibold">
                  {check.sampleRows === check.totalRows
                    ? 'This file still holds only the template’s example.'
                    : `${rowsText(check.sampleRows)} still ${check.sampleRows === 1 ? 'is' : 'are'} the template’s example.`}
                </span>{' '}
                If you typed your data in Numbers or Excel, it may be saved in a different file: export it as CSV (or .xlsx) and choose that one.
              </p>
            </div>
          )}
          {bad > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive bg-destructive/5 p-3 text-sm" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p>
                <span className="font-semibold">{rowsText(bad)} {bad === 1 ? 'has' : 'have'} problems.</span>{' '}
                {good > 0
                  ? 'They will be left out and the rest imported. Download them to fix and upload again.'
                  : 'Nothing can be imported yet. Download the rows, fix the highlighted cells and upload again.'}
              </p>
            </div>
          )}
          {check.ignoredColumns.length > 0 && <p className="text-xs text-muted-foreground">These columns aren’t used and will be ignored: {check.ignoredColumns.join(', ')}</p>}
        </>
      )}

      {check && !blocked && (!done || problemRows.length > 0) && (
        <ImportRowsTable key={done ? 'left-out' : check.jobId} columns={check.columns ?? []} rows={done?.status === 'APPLIED' ? problemRows : rows} />
      )}

      {check && !done && !blocked && (
        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border bg-background py-3">
          <p className="mr-auto text-xs text-muted-foreground">{file?.name}</p>
          <Button variant="ghost" size="sm" onClick={clear} disabled={!!busy}>Remove file</Button>
          {downloadButton}
          <Button size="sm" onClick={apply} disabled={good === 0 || !!busy} data-testid="import-apply">
            {busy === 'apply' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy === 'apply' && progress && progress.total > 0
              ? `Importing ${progress.done} of ${progress.total}…`
              : bad > 0 && good > 0 ? `Import ${rowsText(good)}, skip ${bad}` : `Import ${rowsText(good)}`}
          </Button>
        </div>
      )}
    </div>
  )
}
