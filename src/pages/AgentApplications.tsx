import { useRowGlow } from '@/hooks/useRowGlow'
import { useLeavingRows } from '@/hooks/useLeavingRows'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { TablePager } from '@/components/finance/TablePager'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'
import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, FileText, Clock } from 'lucide-react'
import { SearchIcon, Trash2Icon, UserPlusIcon, XIcon, MailIcon, PhoneIcon, ExternalLinkIcon, UsersIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiStrip } from '@/components/ui/kpi-strip'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { agentApplicationService } from '../services'
import type { AgentApplicationResponse } from '../types'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import { formatDateTime } from '@/lib/date'

export default function AgentApplications() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')
  const appId = searchParams.get('appId')

  const [selectedApp, setSelectedApp] = useState<AgentApplicationResponse | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AgentApplicationResponse | null>(null)
  const [deleting, setDeleting] = useState(false)

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') {
          next.delete(key)
        } else {
          next.set(key, value)
        }
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const closeModal = useCallback(() => {
    updateSearchParams({ mode: undefined, appId: undefined })
  }, [updateSearchParams])

  useEffect(() => {
    if (appId && mode) {
      agentApplicationService.getById(appId).then(setSelectedApp).catch(() => setSelectedApp(null))
    } else {
      setSelectedApp(null)
    }
  }, [appId, mode])

  const query = useDebounced(search.trim())
  const { ref, result, scope, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await agentApplicationService.getPage(page, size, query || undefined) }),
    query, "Couldn't load applications",
    { page: currentPage - 1, setPage: page => updateSearchParams({ page: page > 0 ? String(page + 1) : undefined }) })
  const [total, setTotal] = useState<number | null>(null)
  const loadTotal = useCallback(() => { agentApplicationService.getPage(0, 1).then(p => setTotal(p.totalElements)).catch(() => {}) }, [])
  useEffect(loadTotal, [loadTotal])
  const refresh = () => { reload(); loadTotal() }
  useLiveSignal('/topic/agent-applications', refresh)

  const glow = useRowGlow(result?.page.content, scope, result?.page.totalElements)
  const { leave, leavingClass } = useLeavingRows()
  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await agentApplicationService.delete(deleteTarget.id)
      toast.success('Application deleted')
      leave([deleteTarget.id])
      setTimeout(refresh, 150)
      setDeleteTarget(null)
      if (selectedApp?.id === deleteTarget.id) {
        closeModal()
      }
    } catch {
      toast.error("Couldn't delete application")
    } finally {
      setDeleting(false)
    }
  }

  const handleViewDetail = (app: AgentApplicationResponse) => {
    updateSearchParams({ mode: 'view', appId: app.id })
  }

  const handleAgentCreated = async () => {
    if (selectedApp) {
      try {
        await agentApplicationService.delete(selectedApp.id)
      } catch {
        // Silently handle - application might already be deleted
      }
    }
    closeModal()
    toast.success('Agent created from application')
    refresh()
  }

  const handleCreateFromApp = () => {
    updateSearchParams({ mode: 'create' })
  }

  const formatDate = (iso: string) => {
    return formatDateTime(iso)
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <Button aria-label="Back" variant="ghost" size="icon" onClick={() => navigate('/agents')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search by name, email, or phone"
              placeholder="Search by name, email, or phone..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: '1' })}
            />
          </div>
          {search && (
            <Button aria-label="Close" variant="ghost" size="sm" onClick={() => updateSearchParams({ search: undefined, page: '1' })}>
              <XIcon className="h-4 w-4" />
            </Button>
          )}
        </div>

        <KpiStrip items={[
          { label: 'Total Applications', value: total ?? '—', icon: FileText, tone: 'info' },
          { label: 'Pending Review', value: total ?? '—', icon: UsersIcon, tone: 'warning' },
          { label: 'Conversion Rate', value: "—", icon: UserPlusIcon, tone: 'purple' },
        ]} />
      </div>

      {/* Table area */}
      <div ref={ref} className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={result?.page.content ?? []}
            loading={loading}
            getRowKey={(app) => app.id}
            rowClassName={(app) => leavingClass(app.id) ?? glow(app.id)}
            onRowClick={(app) => handleViewDetail(app)}
            empty={
              <EmptyState icon={FileText} title={search ? 'No matching applications' : 'No applications yet'} size="sm" className="py-0" />
            }
            columns={[
              { id: 'name', header: 'Name', className: 'font-medium',
                cell: (app) => (
                  <>
                    {app.firstName} {app.lastName}
                  </>
                ) },
              { id: 'email', header: 'Email',
                cell: (app) => (
                  <>
                    {app.email}
                  </>
                ) },
              { id: 'phone', header: 'Phone',
                cell: (app) => (
                  <>
                    {app.phoneNumber}
                  </>
                ) },
              { id: 'submitted', header: 'Submitted', className: 'text-muted-foreground text-sm',
                cell: (app) => (
                  <>
                    {formatDate(app.createdAt)}
                  </>
                ) },
              { id: 'actions', header: 'Actions', width: 'w-[100px]',
                cell: (app) => (
                  <>
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      <Button aria-label="Open" variant="ghost" size="icon-sm" onClick={() => handleViewDetail(app)}>
                        <ExternalLinkIcon className="size-3.5" />
                      </Button>
                      <Button aria-label="Delete" variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(app)}>
                        <Trash2Icon className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </>
                ) },
            ]}
          />
      </div>

      <TablePager {...pager} />

      {/* Detail modal */}
      <Dialog open={mode === 'view' && !!selectedApp} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-brand-green" />
            Application Details
          </DialogTitle>
          {selectedApp && (
            <div className="space-y-6">
              <div className="rounded-lg border p-4 space-y-4">
                <div className="grid grid-cols-[100px_1fr] gap-y-3 text-sm">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{selectedApp.firstName} {selectedApp.lastName}</span>

                  <span className="text-muted-foreground">Email</span>
                  <span className="font-medium flex items-center gap-2">
                    <MailIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    {selectedApp.email}
                  </span>

                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-medium flex items-center gap-2">
                    <PhoneIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    {selectedApp.phoneNumber}
                  </span>

                  <span className="text-muted-foreground">Submitted</span>
                  <span className="font-medium flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatDate(selectedApp.createdAt)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-brand-green/20 bg-brand-green/5 p-4">
                <p className="text-sm font-medium text-brand-green mb-2">Create an account for this applicant</p>
                <p className="text-xs text-muted-foreground mb-4">
                  Create an agent account with their details pre-filled. The application will be auto-deleted after creation.
                </p>
                <Button className="w-full" onClick={handleCreateFromApp}>
                  <UserPlusIcon className="h-4 w-4 mr-2" />
                  Create Agent from Application
                </Button>
              </div>

              <Separator />

              <div className="flex justify-end">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => { closeModal(); setDeleteTarget(selectedApp) }}
                >
                  <Trash2Icon className="h-4 w-4 mr-2" />
                  Delete Application
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Agent modal */}
      {selectedApp && (
        <AgentCreateModal
          isOpen={mode === 'create'}
          onClose={closeModal}
          onSuccess={handleAgentCreated}
          initialData={{
            email: selectedApp.email,
            firstName: selectedApp.firstName,
            lastName: selectedApp.lastName,
            phoneNumber: selectedApp.phoneNumber,
          }}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Application</AlertDialogTitle>
            <AlertDialogDescription>
              Delete application from{' '}
              <span className="font-medium">{deleteTarget?.firstName} {deleteTarget?.lastName}</span>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
