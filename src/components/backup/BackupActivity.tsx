import { RotateCcw } from 'lucide-react'
import { DownloadIcon, PlusIcon, TriangleAlertIcon, UploadIcon } from '@animateicons/react/lucide'
import { TablePager } from '@/components/finance/TablePager'
import { SkeletonTable } from '@/components/ui/skeleton'
import { useServerPage } from '@/hooks/useServerPage'
import { timeAgo } from '@/lib/date'
import { backupService } from '@/services/backupService'

const ACTION_ICON_MAP: Record<string, string> = {
  CREATE: 'create',
  UPLOAD: 'upload',
  DOWNLOAD: 'download',
  RESTORE: 'restore',
  ERROR: 'error',
}

/** Who made, downloaded or restored a backup, newest first, a page at a time. */
export function BackupActivity() {
  const { result, loading, failed, pager } = useServerPage(
    async (page, size) => ({ page: await backupService.getAuditLogs(page, size) }), '', "Couldn't load the activity log", undefined, 6)
  const logs = result?.page.content ?? []

  if (loading) return <SkeletonTable rows={4} />
  if (logs.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{failed ? "Couldn't load the activity log" : 'Nothing recorded yet'}</p>
  return (
    <>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-4">
        {logs.map(log => (
          <div
            key={log.id}
            className="flex items-start gap-3 rounded-lg border p-3 text-sm"
          >
            <div className="mt-0.5 shrink-0">
              {ACTION_ICON_MAP[log.action] === 'create' && (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-700">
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
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-700">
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
      {pager.pages > 1 && <TablePager {...pager} />}
    </>
  )
}
