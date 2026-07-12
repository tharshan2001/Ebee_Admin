import { motion, useReducedMotion } from 'motion/react'
import { staggerContainer } from '../lib/animation'
import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, FileText, Clock } from 'lucide-react'
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon, Trash2Icon, UserPlusIcon, XIcon, MailIcon, PhoneIcon, ExternalLinkIcon, UsersIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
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

const ITEMS_PER_PAGE = 10

export default function AgentApplications() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')
  const appId = searchParams.get('appId')

  const [applications, setApplications] = useState<AgentApplicationResponse[]>([])
  const [loading, setLoading] = useState(true)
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
      setSelectedApp(null) // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [appId, mode])

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true)
      const data = await agentApplicationService.getAll()
      setApplications(data)
    } catch {
      toast.error('Could not load applications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchApplications() // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchApplications])

  const filtered = applications.filter(app => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      app.firstName.toLowerCase().includes(q) ||
      app.lastName.toLowerCase().includes(q) ||
      app.email.toLowerCase().includes(q) ||
      app.phoneNumber.includes(q)
    )
  })

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE)
  const paginated = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await agentApplicationService.delete(deleteTarget.id)
      toast.success('Application deleted')
      setApplications(prev => prev.filter(a => a.id !== deleteTarget.id))
      setDeleteTarget(null)
      if (selectedApp?.id === deleteTarget.id) {
        closeModal()
      }
    } catch {
      toast.error('Failed to delete application')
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
        setApplications(prev => prev.filter(a => a.id !== selectedApp.id))
      } catch {
        // Silently handle - application might already be deleted
      }
    }
    closeModal()
    toast.success('Agent created from application')
    await fetchApplications()
  }

  const handleCreateFromApp = () => {
    updateSearchParams({ mode: 'create' })
  }

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPages - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  const setPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
      <Skeleton className="h-96 w-full rounded-lg" />
    </div>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/agents')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or phone..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value || undefined, page: '1' })}
            />
          </div>
          {search && (
            <Button variant="ghost" size="sm" onClick={() => updateSearchParams({ search: undefined, page: '1' })}>
              <XIcon className="h-4 w-4" />
            </Button>
          )}
        </div>

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-3 gap-4">
          <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={FileText} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Total Applications" value={applications.length} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={UsersIcon} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Pending Review" value={applications.length} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={UserPlusIcon} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Conversion Rate" value="—" />
          </motion.div>
        </motion.div>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {paginated.length === 0 ? (
                  <tr>
                    <TableCell colSpan={5} className="h-32 text-center">
                      <EmptyState icon={FileText} title={search ? 'No matching applications' : 'No applications yet'} size="sm" className="py-0" />
                    </TableCell>
                  </tr>
                ) : (
                  paginated.map((app) => (
                    <tr key={app.id} className="cursor-pointer" onClick={() => handleViewDetail(app)}>
                      <TableCell className="pl-4 sm:pl-6 lg:pl-8 font-medium">
                        {app.firstName} {app.lastName}
                      </TableCell>
                      <TableCell>{app.email}</TableCell>
                      <TableCell>{app.phoneNumber}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDate(app.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                          <Button variant="ghost" size="icon-sm" onClick={() => handleViewDetail(app)}>
                            <ExternalLinkIcon className="size-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(app)}>
                            <Trash2Icon className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} applications
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="h-8" disabled={currentPage === 1} onClick={() => setPage(Math.max(1, currentPage - 1))}>
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {getPageNumbers().map((page, i) =>
              typeof page === 'string' ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
              ) : (
                <Button key={page} variant={page === currentPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setPage(page)}>
                  {page}
                </Button>
              )
            )}
            <Button variant="outline" size="sm" className="h-8" disabled={currentPage === totalPages} onClick={() => setPage(Math.min(totalPages, currentPage + 1))}>
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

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
                <p className="text-sm font-medium text-brand-green mb-2">Ready to onboard this applicant?</p>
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
              Are you sure you want to delete the application from{' '}
              <span className="font-medium">{deleteTarget?.firstName} {deleteTarget?.lastName}</span>?
              This action cannot be undone.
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
