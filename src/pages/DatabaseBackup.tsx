import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { Database, HardDrive, Clock, Plus, Upload, Download, RotateCcw, TriangleAlert, Loader2, ScrollText, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from '@/components/ui/dialog'
import { AxiosError } from 'axios'
import { backupService, type BackupInfo } from '../services/backupService'

function getApiErrorMessage(err: unknown): string {
  if (err instanceof AxiosError && err.response?.data && typeof err.response.data === 'object') {
    return (err.response.data as { message?: string }).message ?? err.message
  }
  if (err instanceof Error) return err.message
  return 'An unexpected error occurred'
}

const LOG_STORAGE_KEY = 'ebee_backup_activity_log'
const MAX_LOGS = 100

interface BackupLogEntry {
  id: string
  action: 'create' | 'upload' | 'download' | 'restore' | 'error'
  filename: string
  timestamp: number
  detail?: string
}

function loadLogs(): BackupLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as BackupLogEntry[]) : []
  } catch {
    return []
  }
}

function saveLogs(logs: BackupLogEntry[]) {
  localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs))
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function DatabaseBackup() {
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [restoreStep, setRestoreStep] = useState<'confirm' | 'result'>('confirm')
  const [restoring, setRestoring] = useState(false)
  const [restoreResult, setRestoreResult] = useState<{ restoredFrom: string; preRestoreBackup: string } | null>(null)
  const [selectedBackup, setSelectedBackup] = useState<string | null>(null)
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [logs, setLogs] = useState<BackupLogEntry[]>([])

  useEffect(() => {
    setLogs(loadLogs())
  }, [])

  function addLog(entry: Omit<BackupLogEntry, 'id' | 'timestamp'>) {
    const newEntry: BackupLogEntry = {
      ...entry,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    }
    setLogs((prev) => {
      const updated = [newEntry, ...prev].slice(0, MAX_LOGS)
      saveLogs(updated)
      return updated
    })
  }

  function clearLogs() {
    setLogs([])
    localStorage.removeItem(LOG_STORAGE_KEY)
  }

  async function fetchBackups() {
    try {
      const data = await backupService.listBackups()
      setBackups(data)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBackups()
  }, [])

  async function handleCreateBackup() {
    setCreating(true)
    try {
      const result = await backupService.createBackup()
      if (result) {
        addLog({ action: 'create', filename: result.name })
        toast.success(`Backup created: ${result.name}`)
        await fetchBackups()
      }
    } catch (err) {
      const msg = getApiErrorMessage(err)
      addLog({ action: 'error', filename: '', detail: msg })
      toast.error(msg)
    } finally {
      setCreating(false)
    }
  }

  async function handleDownload(name: string) {
    try {
      const blob = await backupService.downloadBackup(name)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      addLog({ action: 'download', filename: name })
    } catch (err) {
      const msg = getApiErrorMessage(err)
      addLog({ action: 'error', filename: name, detail: msg })
      toast.error(msg)
    }
  }

  function handleRestoreClick(name: string) {
    setSelectedBackup(name)
    setRestoreStep('confirm')
    setRestoreResult(null)
    setShowRestoreDialog(true)
  }

  async function handleConfirmRestore() {
    if (!selectedBackup) return
    setRestoring(true)
    try {
      const result = await backupService.restoreBackup(selectedBackup)
      if (result) {
        setRestoreResult(result)
        setRestoreStep('result')
        addLog({
          action: 'restore',
          filename: selectedBackup,
          detail: `Pre-restore backup: ${result.preRestoreBackup}`,
        })
        toast.success(`Restored from ${selectedBackup}`)
        await fetchBackups()
      }
    } catch (err) {
      const msg = getApiErrorMessage(err)
      addLog({ action: 'error', filename: selectedBackup, detail: msg })
      toast.error(msg)
      setShowRestoreDialog(false)
    } finally {
      setRestoring(false)
    }
  }

  async function handleUpload(file: File) {
    if (!file.name.endsWith('.dump')) {
      addLog({ action: 'error', filename: file.name, detail: 'Only .dump files supported' })
      toast.error('Only .dump files are supported')
      return
    }
    setUploading(true)
    try {
      const result = await backupService.uploadBackup(file)
      if (result) {
        addLog({
          action: result.verified ? 'upload' : 'error',
          filename: result.name,
          detail: result.verified ? undefined : 'File uploaded but is not a valid dump (verification failed)',
        })
        if (result.verified) {
          toast.success(`Uploaded: ${result.name}`)
        } else {
          toast.warning(`Uploaded: ${result.name} — not a valid dump`)
        }
        await fetchBackups()
      }
    } catch (err) {
      const msg = getApiErrorMessage(err)
      addLog({ action: 'error', filename: file.name, detail: msg })
      toast.error(msg)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleUpload(file)
  }

  const latestBackup = backups.length > 0 ? backups[0] : null
  const totalSize = backups.reduce((sum, b) => sum + b.size, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Database Backup</h1>
        <Button onClick={handleCreateBackup} disabled={creating}>
          {creating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-2 h-4 w-4" />
          )}
          Backup Now
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
              <HardDrive className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Backups</p>
              <p className="text-2xl font-bold">{backups.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Latest Backup</p>
              <p className="text-2xl font-bold">
                {latestBackup ? timeAgo(latestBackup.lastModified) : '—'}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Size</p>
              <p className="text-2xl font-bold">{formatBytes(totalSize)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div
        className="flex cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed border-muted-foreground/25 p-6 transition-colors hover:border-muted-foreground/50"
        onClick={() => fileInputRef.current?.click()}
      >
        {uploading ? (
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        ) : (
          <Upload className="h-8 w-8 text-muted-foreground" />
        )}
        <div>
          <p className="font-medium">Upload a backup file</p>
          <p className="text-sm text-muted-foreground">Click to select a .dump file</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".dump"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : backups.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
              <Database className="h-12 w-12" />
              <p className="font-medium">No backups yet</p>
              <p className="text-sm">Click "Backup Now" to create your first backup</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-40">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.map((backup) => (
                  <TableRow key={backup.name}>
                    <TableCell className="font-medium">{backup.name}</TableCell>
                    <TableCell>{formatBytes(backup.size)}</TableCell>
                    <TableCell>{formatDate(backup.lastModified)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownload(backup.name)}
                        >
                          <Download className="mr-1 h-4 w-4" />
                          Download
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRestoreClick(backup.name)}
                        >
                          <RotateCcw className="mr-1 h-4 w-4" />
                          Restore
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-base font-semibold">Recent Activity</h2>
              <Badge variant="secondary" className="ml-1">
                {logs.length}
              </Badge>
            </div>
            {logs.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearLogs}>
                <Trash2 className="mr-1 h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
          {logs.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No activity yet. Perform a backup operation to see logs here.
            </p>
          ) : (
            <ScrollArea className="h-72">
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                  >
                    <div className="mt-0.5 shrink-0">
                      {log.action === 'create' && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-600">
                          <Plus className="h-3.5 w-3.5" />
                        </div>
                      )}
                      {log.action === 'upload' && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                          <Upload className="h-3.5 w-3.5" />
                        </div>
                      )}
                      {log.action === 'download' && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                          <Download className="h-3.5 w-3.5" />
                        </div>
                      )}
                      {log.action === 'restore' && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                          <RotateCcw className="h-3.5 w-3.5" />
                        </div>
                      )}
                      {log.action === 'error' && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100 text-red-600">
                          <TriangleAlert className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <p className="font-medium capitalize">{log.action}</p>
                      {log.filename && (
                        <p className="text-xs text-muted-foreground font-mono">
                          {log.filename}
                        </p>
                      )}
                      {log.detail && (
                        <p className="text-xs text-muted-foreground">{log.detail}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {timeAgo(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={showRestoreDialog}
        onOpenChange={(open) => {
          if (!open) {
            setRestoreStep('confirm')
            setRestoreResult(null)
            setSelectedBackup(null)
          }
          setShowRestoreDialog(open)
        }}
      >
        <DialogContent className="sm:max-w-md">
          {restoreStep === 'confirm' ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-amber-600">
                  <TriangleAlert className="h-5 w-5" />
                  <DialogTitle>Restore Backup</DialogTitle>
                </div>
                <DialogDescription className="pt-2">
                  This will drop the current database and restore from{' '}
                  <span className="font-medium text-foreground">{selectedBackup}</span>.
                  A pre-restore backup will be created automatically as a safety net.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setShowRestoreDialog(false)}
                  disabled={restoring}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirmRestore}
                  disabled={restoring}
                >
                  {restoring ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="mr-2 h-4 w-4" />
                  )}
                  Restore
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Restore Complete</DialogTitle>
                <DialogDescription className="space-y-2 pt-2">
                  <p>
                    Database restored from{' '}
                    <span className="font-medium text-foreground">{restoreResult?.restoredFrom}</span>.
                  </p>
                  <p>
                    Pre-restore backup saved as{' '}
                    <span className="font-medium text-foreground">{restoreResult?.preRestoreBackup}</span>.
                  </p>
                </DialogDescription>
              </DialogHeader>
              <DialogFooter showCloseButton />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
