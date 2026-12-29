import { useState, useEffect, useCallback } from 'react'
import { LogIn, LogOut, RotateCcw, Ban, XCircle, Truck, Coins, RefreshCw, Loader2 } from 'lucide-react'
import { ActivityIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { auditLogService, type AuditLogEntry } from '@/services/auditLogService'

interface Props {
  isOpen: boolean
  onClose: () => void
  profileId: string
}

function getActionMeta(action: string) {
  const upper = action.toUpperCase()
  if (['LOGIN'].includes(upper)) return { icon: LogIn, color: 'text-blue-600 bg-blue-100' }
  if (['LOGOUT'].includes(upper)) return { icon: LogOut, color: 'text-gray-600 bg-gray-100' }
  if (['CREATE', 'DRIVER_CREATE', 'AGENT_APPROVE', 'AGENT_ACTIVATE'].includes(upper)) return { icon: PlusIcon, color: 'text-green-700 bg-green-100' }
  if (['DELETE', 'AGENT_REJECT', 'AGENT_DEACTIVATE'].includes(upper)) return { icon: XCircle, color: 'text-red-600 bg-red-100' }
  if (['UPDATE', 'DRIVER_UPDATE'].includes(upper)) return { icon: RefreshCw, color: 'text-indigo-600 bg-indigo-100' }
  if (['STATUS_CHANGE', 'DELIVERY_STATUS_CHANGE', 'DRIVER_AVAILABILITY_CHANGE'].includes(upper)) return { icon: Truck, color: 'text-amber-700 bg-amber-100' }
  if (['DELIVERY_ASSIGN'].includes(upper)) return { icon: Truck, color: 'text-purple-600 bg-purple-100' }
  if (['PASSWORD_RESET', 'PASSWORD_CHANGE', 'FORGOT_PASSWORD'].includes(upper)) return { icon: RotateCcw, color: 'text-orange-600 bg-orange-100' }
  if (['COMMISSION_APPROVE', 'COMMISSION_PROCESS', 'COMMISSION_PAY'].includes(upper)) return { icon: Coins, color: 'text-emerald-700 bg-emerald-100' }
  if (['COMMISSION_CANCEL', 'COMMISSION_REJECT'].includes(upper)) return { icon: Ban, color: 'text-rose-600 bg-rose-100' }
  return { icon: ActivityIcon, color: 'text-gray-600 bg-gray-100' }
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

const FILTER_OPTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'LOGIN', label: 'Login' },
  { value: 'LOGOUT', label: 'Logout' },
  { value: 'CREATE', label: 'Create' },
  { value: 'UPDATE', label: 'Update' },
  { value: 'DELETE', label: 'Delete' },
  { value: 'STATUS_CHANGE', label: 'Status Change' },
  { value: 'PASSWORD_RESET', label: 'Password Reset' },
  { value: 'PASSWORD_CHANGE', label: 'Password Change' },
]

export default function AuditTrailDialog({ isOpen, onClose, profileId }: Props) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [logPage, setLogPage] = useState(0)
  const [logTotalPages, setLogTotalPages] = useState(0)
  const [logLoading, setLogLoading] = useState(false)
  const [logFilter, setLogFilter] = useState('')

  const fetchAuditLogs = useCallback(async (page = 0) => {
    setLogLoading(true)
    try {
      const result = await auditLogService.list({ performedBy: profileId, page, size: 10, action: logFilter || undefined })
      setLogs(result.content)
      setLogPage(result.number)
      setLogTotalPages(result.totalPages)
    } catch {
      // page load failed silently
    } finally {
      setLogLoading(false)
    }
  }, [profileId, logFilter])

  useEffect(() => {
    if (isOpen) fetchAuditLogs() // eslint-disable-line react-hooks/set-state-in-effect
  }, [isOpen, fetchAuditLogs])

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto p-0 gap-0">
        <div className="sticky top-0 z-10 bg-popover px-6 py-4 border-b border-border">
          <div className="flex items-center justify-between">
            <DialogTitle>Audit Trail</DialogTitle>
            <select
              value={logFilter}
              onChange={(e) => { setLogFilter(e.target.value); setLogPage(0) }}
              className="h-7 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
            >
              {FILTER_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="px-6 py-4">
          {logLoading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ActivityIcon className="mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No audit trail entries found.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {logs.map((log) => {
                const meta = getActionMeta(log.action)
                const Icon = meta.icon
                return (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-lg p-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${meta.color}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-foreground">{log.action}</span>
                        <span className="rounded border border-border px-1 py-0.5 text-xs text-muted-foreground uppercase">
                          {log.entityType}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground truncate">{log.summary}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(log.createdAt)}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 z-10 bg-popover flex items-center justify-between border-t border-border px-6 py-3">
          <p className="text-xs text-muted-foreground">
            Page {logPage + 1} of {Math.max(1, logTotalPages)}
          </p>
          <div className="flex items-center gap-1">
            <Button aria-label="Previous"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              disabled={logPage === 0 || logLoading}
              onClick={() => fetchAuditLogs(logPage - 1)}
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
            </Button>
            <Button aria-label="Next"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              disabled={logPage >= logTotalPages - 1 || logLoading}
              onClick={() => fetchAuditLogs(logPage + 1)}
            >
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
