import { useState, useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { staggerContainer } from '../lib/animation'
import { toast } from '@/lib/toast'
import { trackUpload } from '@/lib/uploadToast'
import { Database, HardDrive, Clock, RotateCcw, Loader2, ScrollText, CircuitBoard } from 'lucide-react'
import { PlusIcon, UploadIcon, DownloadIcon, TriangleAlertIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from '@/components/ui/dialog'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { AxiosError } from 'axios'
import { backupService, type BackupInfo, type BackupAuditLogEntry } from '../services/backupService'
import { formatDateTime } from '@/lib/date'
import { useAuthStore } from '@/stores/authStore'

const ACTION_ICON_MAP: Record<string, string> = {
  CREATE: 'create',
  UPLOAD: 'upload',
  DOWNLOAD: 'download',
  RESTORE: 'restore',
  ERROR: 'error',
}

function getApiErrorMessage(err: unknown): string {
  if (err instanceof AxiosError && err.response?.data && typeof err.response.data === 'object') {
    return (err.response.data as { message?: string }).message ?? err.message
  }
  if (err instanceof Error) return err.message
  return 'An unexpected error occurred'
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
  return formatDateTime(timestamp)
}

const ITEMS_PER_PAGE = 10
export default function DatabaseBackup() {
  // The server lets only the super admin take a whole copy of the database, or replace it.
  const isSuperAdmin = useAuthStore(s => s.user?.role) === 'SUPER_ADMIN'
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [restoreStep, setRestoreStep] = useState<'confirm' | 'result'>('confirm')
  const [restoring, setRestoring] = useState(false)
  const [restoreResult, setRestoreResult] = useState<{ restoredFrom: string; preRestoreBackup: string } | null>(null)
  const [selectedBackup, setSelectedBackup] = useState<string | null>(null)
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const [showActivityDialog, setShowActivityDialog] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [logs, setLogs] = useState<BackupAuditLogEntry[]>([])
  const [backupPage, setBackupPage] = useState(0)

  // OTP state
  const [showOtpDialog, setShowOtpDialog] = useState(false)
  const [otpAction, setOtpAction] = useState<{ type: 'backup' | 'restore' | 'upload' | 'download'; file?: File; filename?: string } | null>(null)
  const [otpValue, setOtpValue] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)

  async function fetchAuditLogs() {
    try {
      const data = await backupService.getAuditLogs()
      setLogs(data)
    } catch (err) {
      console.error('[DatabaseBackup] failed to fetch audit logs:', err)
    }
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const data = await backupService.getAuditLogs()
        if (!cancelled) setLogs(data)
      } catch (err) {
        if (!cancelled) console.error('[DatabaseBackup] failed to fetch audit logs:', err)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  async function fetchBackups() {
    try {
      const data = await backupService.listBackups()
      setBackups(data.sort((a, b) => b.lastModified - a.lastModified))
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const data = await backupService.listBackups()
        if (!cancelled) setBackups(data.sort((a, b) => b.lastModified - a.lastModified))
      } catch (err) {
        if (!cancelled) toast.error(getApiErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  async function sendOtpAndPrompt(action: { type: 'backup' | 'restore' | 'upload' | 'download'; file?: File; filename?: string }) {
    try {
      await backupService.sendOtp()
      setOtpAction(action)
      setOtpValue('')
      setShowOtpDialog(true)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  async function handleCreateBackup() {
    setCreating(true)
    try {
      await sendOtpAndPrompt({ type: 'backup' })
    } finally {
      setCreating(false)
    }
  }

  async function handleDownload(name: string) {
    await sendOtpAndPrompt({ type: 'download', filename: name })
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
      await sendOtpAndPrompt({ type: 'restore' })
    } finally {
      setRestoring(false)
    }
  }

  async function handleUpload(file: File) {
    setUploading(true)
    try {
      await sendOtpAndPrompt({ type: 'upload', file })
    } finally {
      setUploading(false)
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.dump')) {
      toast.error('Only .dump files are supported')
      return
    }
    handleUpload(file)
  }

  async function handleOtpSubmit() {
    if (!otpAction || otpValue.length !== 6) return
    setOtpLoading(true)
    try {
      switch (otpAction.type) {
        case 'backup': {
          const result = await backupService.createBackup(otpValue)
          if (result) {
            toast.success(`Backup created: ${result.name}`)
            await Promise.all([fetchBackups(), fetchAuditLogs()])
          }
          break
        }
        case 'restore': {
          if (!selectedBackup) return
          const result = await backupService.restoreBackup(selectedBackup, otpValue)
          if (result) {
            setRestoreResult(result)
            setRestoreStep('result')
            toast.success(`Restored from ${selectedBackup}`)
            await Promise.all([fetchBackups(), fetchAuditLogs()])
          }
          break
        }
        case 'upload': {
          if (!otpAction.file) return
          const upload = trackUpload(otpAction.file)
          let result
          try {
            result = await backupService.uploadBackup(otpAction.file, otpValue, upload.onProgress)
          } finally {
            upload.dismiss()
          }
          if (result) {
            if (result.verified) {
              toast.success(`Uploaded: ${result.name}`)
            } else {
              toast.warning(`Uploaded: ${result.name}`, { description: "The file didn't pass the dump check." })
            }
            await Promise.all([fetchBackups(), fetchAuditLogs()])
          }
          break
        }
        case 'download': {
          if (!otpAction.filename) return
          const blob = await backupService.downloadBackup(otpAction.filename, otpValue)
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = otpAction.filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
          await fetchAuditLogs()
          break
        }
      }
      setShowOtpDialog(false)
      setOtpAction(null)
    } catch (err) {
      const msg = getApiErrorMessage(err)
      toast.error(msg)
    } finally {
      setOtpLoading(false)
    }
  }

  const latestBackup = backups.length > 0 ? backups[0] : null
  const totalSize = backups.reduce((sum, b) => sum + b.size, 0)
  const totalBackupPages = Math.ceil(backups.length / ITEMS_PER_PAGE)
  const paginatedBackups = backups.slice(backupPage * ITEMS_PER_PAGE, (backupPage + 1) * ITEMS_PER_PAGE)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">

          {logs.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setShowActivityDialog(true)}>
              <ScrollText className="mr-1.5 h-4 w-4" />
              Activity Log
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".dump"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                {uploading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <UploadIcon className="mr-2 h-4 w-4" />
                )}
                Upload
              </Button>
            </>
          )}
          <Button onClick={handleCreateBackup} disabled={creating}>
            {creating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <PlusIcon className="mr-2 h-4 w-4" />
            )}
            Backup Now
          </Button>
        </div>
      </div>

      {/* Stats + Upload (fixed) */}
      <div className="shrink-0 space-y-6 mb-6">
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid gap-4 sm:grid-cols-3">
          <motion.div><Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Backups</p>
                <p className="text-base font-semibold">{backups.length}</p>
              </div>
            </CardContent>
          </Card></motion.div>
          <motion.div><Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Latest Backup</p>
                <p className="text-base font-semibold">
                  {latestBackup ? timeAgo(latestBackup.lastModified) : '—'}
                </p>
              </div>
            </CardContent>
          </Card></motion.div>
          <motion.div><Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Size</p>
                <p className="text-base font-semibold">{formatBytes(totalSize)}</p>
              </div>
            </CardContent>
          </Card></motion.div>
        </motion.div>

      </div>

      {/* Backup list (scrolls) */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : backups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
            <Database className="h-12 w-12" />
            <EmptyState icon={Database} title="No backups yet" size="sm" />
            <p className="text-sm">Click {'\u201C'}Backup Now{'\u201D'} to create your first backup</p>
          </div>
        ) : (
          <DataTable
            rows={paginatedBackups}
            getRowKey={(backup) => backup.name}
            rowClassName={() => 'has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            tableClassName="text-xs"
            columns={[
              { id: 'name', header: 'Name',
                cell: (backup) => (
                  <>
                    <div className="flex items-center gap-2">
                      <CircuitBoard className="h-3.5 w-3.5 text-muted-foreground" />
                      {backup.name}
                    </div>
                  </>
                ) },
              { id: 'size', header: 'Size',
                cell: (backup) => (
                  <>
                    {formatBytes(backup.size)}
                  </>
                ) },
              { id: 'date', header: 'Date',
                cell: (backup) => (
                  <>
                    {formatDate(backup.lastModified)}
                  </>
                ) },
              { id: 'actions', header: 'Actions', width: 'w-40',
                cell: (backup) => (
                  <>
                    <div className="flex gap-1">
                      {isSuperAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleDownload(backup.name)}
                          >
                            <DownloadIcon className="mr-1 h-3.5 w-3.5" />
                            Download
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleRestoreClick(backup.name)}
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Restore
                          </Button>
                        </>
                      )}
                    </div>
                  </>
                ) },
            ]}
          />
        )}
      </div>

      {/* Pagination */}
      {totalBackupPages > 1 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {backupPage * ITEMS_PER_PAGE + 1}&ndash;
            {Math.min((backupPage + 1) * ITEMS_PER_PAGE, backups.length)} of {backups.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setBackupPage(backupPage - 1)} disabled={backupPage === 0} className="h-8">
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {Array.from({ length: totalBackupPages }).map((_, i) => (
              <Button key={i} variant={i === backupPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setBackupPage(i)}>
                {i + 1}
              </Button>
            ))}
            <Button variant="outline" size="sm" onClick={() => setBackupPage(backupPage + 1)} disabled={backupPage >= totalBackupPages - 1} className="h-8">
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* OTP Dialog */}
      <Dialog open={showOtpDialog} onOpenChange={(open) => { if (!open) { setShowOtpDialog(false); setOtpAction(null) } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Enter OTP</DialogTitle>
            <DialogDescription>
              OTP sent to your email & phone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-4">
            <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue} pattern="^\d+$">
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowOtpDialog(false); setOtpAction(null) }} disabled={otpLoading}>
              Cancel
            </Button>
            <Button onClick={handleOtpSubmit} disabled={otpValue.length !== 6 || otpLoading}>
              {otpLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Verify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activity Log Dialog */}
      <Dialog open={showActivityDialog} onOpenChange={setShowActivityDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Activity Log</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0">
            <div className="space-y-2 pr-4">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="mt-0.5 shrink-0">
                    {ACTION_ICON_MAP[log.action] === 'create' && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-600">
                        <PlusIcon className="h-3.5 w-3.5" />
                      </div>
                    )}
                    {ACTION_ICON_MAP[log.action] === 'upload' && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                        <UploadIcon className="h-3.5 w-3.5" />
                      </div>
                    )}
                    {ACTION_ICON_MAP[log.action] === 'download' && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                        <DownloadIcon className="h-3.5 w-3.5" />
                      </div>
                    )}
                    {ACTION_ICON_MAP[log.action] === 'restore' && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                        <RotateCcw className="h-3.5 w-3.5" />
                      </div>
                    )}
                    {ACTION_ICON_MAP[log.action] === 'error' && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100 text-red-600">
                        <TriangleAlertIcon className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <p className="font-medium">{log.action.toLowerCase()}</p>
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
                    {timeAgo(new Date(log.createdAt).getTime())}
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Restore Dialog */}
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
                  <TriangleAlertIcon className="h-5 w-5" />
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
