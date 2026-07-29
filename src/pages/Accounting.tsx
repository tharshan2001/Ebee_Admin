import { useState, useEffect } from 'react'
import { toast } from '@/lib/toast'
import { Calendar, Lock, Unlock, Archive, Loader2, ChevronLeftIcon, ChevronRightIcon, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { accountingService, type AccountingPeriod, type PeriodActionRequest } from '../services'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const STATUS_COLORS = {
  OPEN: 'success',
  CLOSED: 'warning',
  ARCHIVED: 'neutral',
} as const

export default function Accounting() {
  const [periods, setPeriods] = useState<AccountingPeriod[]>([])
  const [loading, setLoading] = useState(true)
  const [actionDialog, setActionDialog] = useState<{
    type: 'close' | 'reopen' | 'archive' | 'open'
    period: AccountingPeriod | null
    year?: number
    month?: number
  } | null>(null)
  const [reason, setReason] = useState('')
  const [actioning, setActioning] = useState(false)
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())

  const fetchPeriods = async () => {
    try {
      const data = await accountingService.getPeriodsByYear(currentYear)
      setPeriods(data)
    } catch {
      toast.error("Couldn't load periods")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPeriods()
  }, [currentYear])

  const handleOpenPeriod = async () => {
    if (!actionDialog?.year || !actionDialog?.month) return
    setActioning(true)
    try {
      const newPeriod = await accountingService.openPeriod(actionDialog.year, actionDialog.month)
      setPeriods(prev => [...prev.filter(p => !(p.month === newPeriod.month && p.year === newPeriod.year)), newPeriod])
      toast.success(`Opened ${MONTHS[newPeriod.month - 1]} ${newPeriod.year}`)
      setActionDialog(null)
      setReason('')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't open period")
    } finally {
      setActioning(false)
    }
  }

  const handlePeriodAction = async () => {
    if (!actionDialog?.period || !reason.trim()) return
    const request: PeriodActionRequest = {
      periodId: actionDialog.period.id,
      reason: reason.trim(),
    }
    setActioning(true)
    try {
      let updated: AccountingPeriod
      if (actionDialog.type === 'close') {
        updated = await accountingService.closePeriod(request)
      } else if (actionDialog.type === 'reopen') {
        updated = await accountingService.reopenPeriod(request)
      } else {
        updated = await accountingService.archivePeriod(request)
      }
      setPeriods(prev => prev.map(p => p.id === updated.id ? updated : p))
      toast.success(`${actionDialog.type === 'close' ? 'Closed' : actionDialog.type === 'reopen' ? 'Reopened' : 'Archived'} ${MONTHS[updated.month - 1]} ${updated.year}`)
      setActionDialog(null)
      setReason('')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || `Couldn't ${actionDialog.type} period`)
    } finally {
      setActioning(false)
    }
  }

  const canOpenPeriod = (year: number, month: number) => {
    const now = new Date()
    const currentMonth = now.getMonth() + 1
    const currentYear = now.getFullYear()
    if (year > currentYear || (year === currentYear && month > currentMonth)) return false
    return !periods.some(p => p.year === year && p.month === month)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Calendar className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold font-display">Accounting Periods</h2>
            <p className="text-sm text-muted-foreground">
              Manage monthly accounting periods and their status.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentYear(y => y - 1)}
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium w-16 text-center">{currentYear}</span>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentYear(y => y + 1)}
            disabled={currentYear >= new Date().getFullYear()}
          >
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-brand-green/10">
                <Unlock className="h-4 w-4 text-brand-green-deep" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Open Periods</p>
                <p className="text-xl font-bold">{periods.filter(p => p.status === 'OPEN').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50">
                <Lock className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Closed Periods</p>
                <p className="text-xl font-bold">{periods.filter(p => p.status === 'CLOSED').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted">
                <Archive className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Archived</p>
                <p className="text-xl font-bold">{periods.filter(p => p.status === 'ARCHIVED').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Periods Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {periods.map(period => (
            <Card
              key={period.id}
              className={cn(
                'transition-colors',
                period.status === 'OPEN' && 'border-brand-green/30 bg-brand-green/5'
              )}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {MONTHS[period.month - 1]}
                  </CardTitle>
                  <Badge variant={STATUS_COLORS[period.status]} className="text-[10px]">
                    {period.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-xs text-muted-foreground space-y-1">
                  {period.openedAt && (
                    <p>Opened: {new Date(period.openedAt).toLocaleDateString()}</p>
                  )}
                  {period.closedAt && (
                    <p>Closed: {new Date(period.closedAt).toLocaleDateString()}</p>
                  )}
                </div>
                <Separator />
                <div className="flex gap-2">
                  {period.status === 'OPEN' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-7 text-xs"
                        onClick={() => setActionDialog({ type: 'close', period })}
                      >
                        <Lock className="h-3 w-3 mr-1" /> Close
                      </Button>
                    </>
                  )}
                  {period.status === 'CLOSED' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-7 text-xs"
                        onClick={() => setActionDialog({ type: 'reopen', period })}
                      >
                        <Unlock className="h-3 w-3 mr-1" /> Reopen
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-7 text-xs"
                        onClick={() => setActionDialog({ type: 'archive', period })}
                      >
                        <Archive className="h-3 w-3 mr-1" /> Archive
                      </Button>
                    </>
                  )}
                  {period.status === 'ARCHIVED' && (
                    <p className="text-xs text-muted-foreground text-center w-full py-1">Permanently archived</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Empty months that can be opened */}
          {MONTHS.map((month, idx) => {
            const monthNum = idx + 1
            const existing = periods.find(p => p.month === monthNum)
            if (existing) return null
            if (!canOpenPeriod(currentYear, monthNum)) return null

            return (
              <Card
                key={`new-${monthNum}`}
                className="border-dashed border-2 hover:border-primary/50 transition-colors"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base text-muted-foreground">
                      {month}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full h-7 text-xs"
                    onClick={() => setActionDialog({ type: 'open', period: null, year: currentYear, month: monthNum })}
                  >
                    <Unlock className="h-3 w-3 mr-1" /> Open Period
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Open Period Dialog */}
      <Dialog
        open={actionDialog?.type === 'open'}
        onOpenChange={(open) => { if (!open) { setActionDialog(null); setReason('') } }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Open Accounting Period</DialogTitle>
            <DialogDescription>
              {actionDialog?.month && actionDialog?.year
                ? `Open ${MONTHS[actionDialog.month - 1]} ${actionDialog.year}? This will allow transactions to be recorded for this period.`
                : 'Open a new accounting period.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)}>Cancel</Button>
            <Button onClick={handleOpenPeriod} disabled={actioning}>
              {actioning && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Open Period
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Action Dialog (Close/Reopen/Archive) */}
      <Dialog
        open={actionDialog !== null && actionDialog?.type !== 'open'}
        onOpenChange={(open) => { if (!open) { setActionDialog(null); setReason('') } }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {actionDialog?.type === 'close' && 'Close Accounting Period'}
              {actionDialog?.type === 'reopen' && 'Reopen Accounting Period'}
              {actionDialog?.type === 'archive' && 'Archive Accounting Period'}
            </DialogTitle>
            <DialogDescription>
              {actionDialog?.period && `${MONTHS[actionDialog.period.month - 1]} ${actionDialog.period.year}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-start gap-3 rounded-md bg-amber-50 p-3 border border-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-800">
                {actionDialog?.type === 'close' && 'Closing a period will lock all transactions. You can reopen later if needed.'}
                {actionDialog?.type === 'reopen' && 'Reopening will allow new transactions to be recorded for this period.'}
                {actionDialog?.type === 'archive' && 'Archiving is permanent and cannot be undone. All data will be preserved but locked.'}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Input
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter reason for this action"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)}>Cancel</Button>
            <Button
              onClick={handlePeriodAction}
              disabled={actioning || !reason.trim()}
              variant={actionDialog?.type === 'archive' ? 'destructive' : 'default'}
            >
              {actioning && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              {actionDialog?.type === 'close' && 'Close Period'}
              {actionDialog?.type === 'reopen' && 'Reopen Period'}
              {actionDialog?.type === 'archive' && 'Archive Period'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
