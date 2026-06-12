import { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '@/lib/animation'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@//lib/toast'
import { useAuthStore } from '@/stores/authStore'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress, ProgressIndicator, ProgressTrack, ProgressValue, ProgressLabel } from '@/components/ui/progress'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonCard } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Receipt, Wallet, Plus, Search, ChevronLeft, ChevronRight, X,
  Plane, Fuel, Package, Zap, Wrench, MoreHorizontal, Loader2, FileText,
  CheckCircle2, XCircle, Clock, ExternalLink, Upload, Trash2, ArrowUpDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  expenseService,
  type ExpenseResponse,
  type ExpenseCategory,
  type ExpenseStatus,
  type BudgetResponse,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
} from '@/services/expenseService'

const CATEGORY_ICONS: Record<ExpenseCategory, typeof Plane> = {
  TRAVEL: Plane,
  FUEL: Fuel,
  OFFICE_SUPPLIES: Package,
  UTILITIES: Zap,
  MAINTENANCE: Wrench,
  OTHER: MoreHorizontal,
}

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  TRAVEL: 'bg-blue-50 text-blue-700 border-blue-200',
  FUEL: 'bg-amber-50 text-amber-700 border-amber-200',
  OFFICE_SUPPLIES: 'bg-purple-50 text-purple-700 border-purple-200',
  UTILITIES: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  MAINTENANCE: 'bg-rose-50 text-rose-700 border-rose-200',
  OTHER: 'bg-gray-50 text-gray-700 border-gray-200',
}

const CATEGORY_BG_COLORS: Record<ExpenseCategory, string> = {
  TRAVEL: 'bg-blue-500/60 text-blue-600',
  FUEL: 'bg-amber-500/60 text-amber-600',
  OFFICE_SUPPLIES: 'bg-purple-500/60 text-purple-600',
  UTILITIES: 'bg-cyan-500/60 text-cyan-600',
  MAINTENANCE: 'bg-rose-500/60 text-rose-600',
  OTHER: 'bg-gray-500/60 text-gray-600',
}

function getStatusVariant(status: ExpenseStatus): 'warning' | 'success' | 'error' {
  switch (status) {
    case 'PENDING': return 'warning'
    case 'APPROVED': return 'success'
    case 'REJECTED': return 'error'
  }
}

function formatCurrency(n: number) {
  return `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

const ITEMS_PER_PAGE = 20

export default function Expenses() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore(s => s.user)
  const isAdmin = user?.role === 'ADMIN'
  const currentTab = searchParams.get('tab') || 'expenses'
  const mode = searchParams.get('mode')
  const expenseId = searchParams.get('id')
  const budgetId = searchParams.get('budgetId')

  // Expenses state
  const [expenses, setExpenses] = useState<ExpenseResponse[]>([])
  const [expensesLoading, setExpensesLoading] = useState(true)
  const [expensesPage, setExpensesPage] = useState(0)
  const [expensesTotalPages, setExpensesTotalPages] = useState(0)
  const [expensesTotalElements, setExpensesTotalElements] = useState(0)
  const [selectedExpense, setSelectedExpense] = useState<ExpenseResponse | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // Create form
  const [createForm, setCreateForm] = useState({
    category: '' as ExpenseCategory | '',
    amount: '',
    description: '',
    dateIncurred: new Date().toISOString().split('T')[0],
  })
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [creating, setCreating] = useState(false)

  // Approve/reject
  const [rejectReason, setRejectReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  // Budgets state
  const [budgets, setBudgets] = useState<BudgetResponse[]>([])
  const [budgetsLoading, setBudgetsLoading] = useState(false)

  // Budget form
  const [budgetForm, setBudgetForm] = useState({
    category: '' as ExpenseCategory | '',
    periodStart: '',
    periodEnd: '',
    allocatedAmount: '',
  })
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null)
  const [budgetSaving, setBudgetSaving] = useState(false)

  const updateSearchParams = (updates: Record<string, string | undefined>) => {
    console.log('[Expenses] Updating search params:', updates)
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === null) next.delete(key)
        else next.set(key, value)
      }
      return next
    }, { replace: true })
  }

  // Fetch expenses
  useEffect(() => {
    if (currentTab !== 'expenses') return
    console.log('[Expenses] Fetching expenses list', { page: expensesPage, isAdmin })
    setExpensesLoading(true)
    const fetch = isAdmin
      ? expenseService.getAllExpenses(expensesPage, ITEMS_PER_PAGE)
      : expenseService.getMyExpenses().then(data => ({ content: data, totalPages: 1, totalElements: data.length, number: 0, size: data.length }))
    fetch
      .then(res => {
        console.log('[Expenses] Expenses fetched', { count: res.content.length, page: res.number, totalPages: res.totalPages })
        setExpenses(res.content)
        setExpensesTotalPages(isAdmin ? res.totalPages : 1)
        setExpensesTotalElements(res.totalElements)
        if (!isAdmin) setExpensesPage(0)
      })
      .catch((err) => {
        console.error('[Expenses] Failed to fetch expenses', err)
        toast.error('Failed to load expenses')
      })
      .finally(() => setExpensesLoading(false))
  }, [currentTab, expensesPage, isAdmin])

  // Fetch budgets
  useEffect(() => {
    if (currentTab !== 'budgets') return
    console.log('[Expenses] Fetching budgets')
    setBudgetsLoading(true)
    expenseService.getAllBudgets()
      .then((data) => {
        console.log('[Expenses] Budgets fetched', { count: data.length })
        setBudgets(data)
      })
      .catch((err) => {
        console.error('[Expenses] Failed to fetch budgets', err)
        toast.error('Failed to load budgets')
      })
      .finally(() => setBudgetsLoading(false))
  }, [currentTab])

  // Fetch expense detail
  useEffect(() => {
    if (mode === 'view' && expenseId) {
      console.log('[Expenses] Fetching expense detail', { expenseId })
      setDetailLoading(true)
      expenseService.getExpenseById(expenseId)
        .then((data) => {
          console.log('[Expenses] Expense detail fetched', { id: data.id, status: data.status })
          setSelectedExpense(data)
        })
        .catch(() => {
          toast.error('Failed to load expense')
          updateSearchParams({ mode: undefined, id: undefined })
        })
        .finally(() => setDetailLoading(false))
    } else if (!expenseId) {
      setSelectedExpense(null)
    }
  }, [mode, expenseId])

  const closeModal = () => {
    updateSearchParams({ mode: undefined, id: undefined, budgetId: undefined })
    setRejectReason('')
    setCreateForm({ category: '', amount: '', description: '', dateIncurred: new Date().toISOString().split('T')[0] })
    setReceiptFile(null)
    setEditingBudgetId(null)
    setBudgetForm({ category: '', periodStart: '', periodEnd: '', allocatedAmount: '' })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.category || !createForm.amount || !createForm.description || !createForm.dateIncurred) {
      toast.error('Please fill all required fields')
      return
    }
    console.log('[Expenses] Creating expense:', { category: createForm.category, amount: createForm.amount, description: createForm.description, dateIncurred: createForm.dateIncurred, hasReceipt: !!receiptFile })
    setCreating(true)
    try {
      const created = await expenseService.createExpense(
        {
          category: createForm.category as ExpenseCategory,
          amount: parseFloat(createForm.amount),
          description: createForm.description,
          dateIncurred: createForm.dateIncurred,
        },
        receiptFile || undefined,
      )
      console.log('[Expenses] Expense created successfully:', { id: created.id, status: created.status, category: created.category })
      toast.success('Expense created successfully')
      closeModal()
      if (isAdmin) {
        expenseService.getAllExpenses(0, ITEMS_PER_PAGE).then(res => {
          console.log('[Expenses] Refreshed expense list:', { count: res.content.length })
          setExpenses(res.content)
          setExpensesPage(0)
          setExpensesTotalPages(res.totalPages)
          setExpensesTotalElements(res.totalElements)
        })
      } else {
        expenseService.getMyExpenses().then(setExpenses)
      }
    } catch (err: any) {
      console.error('[Expenses] Failed to create expense:', err)
      toast.error(err?.response?.data?.message || 'Failed to create expense')
    } finally {
      setCreating(false)
    }
  }

  const handleApprove = async () => {
    if (!selectedExpense) return
    console.log('[Expenses] Approving expense:', { id: selectedExpense.id, status: selectedExpense.status })
    setActionLoading(true)
    try {
      const updated = await expenseService.approveExpense(selectedExpense.id)
      console.log('[Expenses] Expense approved:', { id: updated.id })
      setSelectedExpense(updated)
      setExpenses(prev => prev.map(e => e.id === updated.id ? updated : e))
      toast.success('Expense approved')
    } catch (err: any) {
      console.error('[Expenses] Failed to approve expense:', err)
      toast.error(err?.response?.data?.message || 'Failed to approve expense')
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!selectedExpense) return
    console.log('[Expenses] Rejecting expense:', { id: selectedExpense.id, reason: rejectReason })
    setActionLoading(true)
    try {
      const updated = await expenseService.rejectExpense(selectedExpense.id, rejectReason || undefined)
      console.log('[Expenses] Expense rejected:', { id: updated.id })
      setSelectedExpense(updated)
      setExpenses(prev => prev.map(e => e.id === updated.id ? updated : e))
      toast.success('Expense rejected')
      setRejectReason('')
    } catch (err: any) {
      console.error('[Expenses] Failed to reject expense:', err)
      toast.error(err?.response?.data?.message || 'Failed to reject expense')
    } finally {
      setActionLoading(false)
    }
  }

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!budgetForm.category || !budgetForm.periodStart || !budgetForm.periodEnd || !budgetForm.allocatedAmount) {
      toast.error('Please fill all fields')
      return
    }
    console.log('[Expenses] Saving budget:', { editingBudgetId, category: budgetForm.category, allocatedAmount: budgetForm.allocatedAmount })
    setBudgetSaving(true)
    try {
      const payload = {
        category: budgetForm.category as ExpenseCategory,
        periodStart: budgetForm.periodStart,
        periodEnd: budgetForm.periodEnd,
        allocatedAmount: parseFloat(budgetForm.allocatedAmount),
      }
      if (editingBudgetId) {
        const updated = await expenseService.updateBudget(editingBudgetId, payload)
        console.log('[Expenses] Budget updated:', { id: updated.id, allocatedAmount: updated.allocatedAmount })
        setBudgets(prev => prev.map(b => b.id === editingBudgetId ? updated : b))
        toast.success('Budget updated')
      } else {
        const created = await expenseService.createBudget(payload)
        console.log('[Expenses] Budget created:', { id: created.id, category: created.category })
        setBudgets(prev => [...prev, created])
        toast.success('Budget created')
      }
      closeModal()
    } catch (err: any) {
      console.error('[Expenses] Failed to save budget:', err)
      toast.error(err?.response?.data?.message || 'Failed to save budget')
    } finally {
      setBudgetSaving(false)
    }
  }

  const openCreateBudget = (category?: ExpenseCategory) => {
    setEditingBudgetId(null)
    setBudgetForm({
      category: category || '',
      periodStart: '',
      periodEnd: '',
      allocatedAmount: '',
    })
    updateSearchParams({ tab: 'budgets', mode: 'create' })
  }

  const openEditBudget = (budget: BudgetResponse) => {
    setEditingBudgetId(budget.id)
    setBudgetForm({
      category: budget.category,
      periodStart: budget.periodStart,
      periodEnd: budget.periodEnd,
      allocatedAmount: String(budget.allocatedAmount),
    })
    updateSearchParams({ tab: 'budgets', mode: 'create' })
  }

  const filteredExpenses = expenses.filter(e => {
    if (categoryFilter && e.category !== categoryFilter) return false
    if (statusFilter && e.status !== statusFilter) return false
    if (searchQuery && !e.description.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  })

  const budgetByCategory = (cat: ExpenseCategory) => budgets.find(b => b.category === cat)

  useEffect(() => {
    console.log('[Expenses] Filters changed, resetting page', { categoryFilter, statusFilter, searchQuery })
    setExpensesPage(0)
  }, [categoryFilter, statusFilter, searchQuery])

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">Expenses</h1>
        </div>
        <Tabs
          value={currentTab}
          onValueChange={(v) => updateSearchParams({ tab: v, mode: undefined, id: undefined })}
        >
          <TabsList>
            <TabsTrigger value="expenses" className="gap-1.5">
              <Receipt className="h-4 w-4" />
              Expenses
            </TabsTrigger>
            <TabsTrigger value="budgets" className="gap-1.5">
              <Wallet className="h-4 w-4" />
              Budgets
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 pt-4">
        <Tabs value={currentTab} onValueChange={(v) => updateSearchParams({ tab: v })}>
          {/* Expenses Tab */}
          <TabsContent value="expenses">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search description..."
                    className="h-8 pl-8 text-sm"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? '')}>
                  <SelectTrigger className="w-[140px] h-8 text-xs">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Categories</SelectItem>
                    {EXPENSE_CATEGORIES.map(cat => (
                      <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? '')}>
                  <SelectTrigger className="w-[130px] h-8 text-xs">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Statuses</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="APPROVED">Approved</SelectItem>
                    <SelectItem value="REJECTED">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <div className="ml-auto">
                  <Button size="sm" className="h-8 gap-1.5" onClick={() => updateSearchParams({ tab: 'expenses', mode: 'create' })}>
                    <Plus className="h-4 w-4" />
                    New Expense
                  </Button>
                </div>
              </div>

              {expensesLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  <SkeletonCard /><SkeletonCard /><SkeletonCard />
                </div>
              ) : filteredExpenses.length === 0 ? (
                <EmptyState icon={Receipt} title="No expenses found" description="Create a new expense to get started" />
              ) : (
                <Card className="border-0 overflow-visible">
                  <CardContent className="p-0">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="text-left font-medium px-4 py-3">Date</th>
                          <th className="text-left font-medium px-4 py-3">Category</th>
                          <th className="text-left font-medium px-4 py-3">Description</th>
                          <th className="text-right font-medium px-4 py-3">Amount</th>
                          <th className="text-center font-medium px-4 py-3">Status</th>
                          <th className="text-left font-medium px-4 py-3">Submitted By</th>
                          <th className="text-center font-medium px-4 py-3 w-20">Receipt</th>
                        </tr>
                      </thead>
                      <motion.tbody variants={staggerContainer} initial="hidden" animate="visible">
                        {filteredExpenses.map((exp) => (
                          <motion.tr
                            key={exp.id}
                            variants={staggerItem}
                            className="group border-b border-border/50 text-sm hover:bg-muted/30 cursor-pointer transition-colors"
                            onClick={() => updateSearchParams({ tab: 'expenses', mode: 'view', id: exp.id })}
                          >
                            <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(exp.dateIncurred)}</td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className={cn('font-normal', CATEGORY_COLORS[exp.category])}>
                                {EXPENSE_CATEGORY_LABELS[exp.category]}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 max-w-[200px] truncate">{exp.description}</td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">{formatCurrency(exp.amount)}</td>
                            <td className="px-4 py-3 text-center">
                              <Badge variant={getStatusVariant(exp.status)} className="capitalize">
                                {exp.status.toLowerCase()}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                              {exp.driverName || exp.createdByName}
                            </td>
                            <td className="px-4 py-3 text-center">
                              {exp.receiptUrl ? (
                                <a
                                  href={exp.receiptUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <FileText className="h-4 w-4" />
                                </a>
                              ) : (
                                <span className="text-muted-foreground/40">—</span>
                              )}
                            </td>
                          </motion.tr>
                        ))}
                      </motion.tbody>
                    </table>
                  </CardContent>
                </Card>
              )}

              {isAdmin && expensesTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Showing {expensesPage * ITEMS_PER_PAGE + 1}–
                    {Math.min((expensesPage + 1) * ITEMS_PER_PAGE, expensesTotalElements)} of {expensesTotalElements}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost" size="sm" className="h-7 w-7 p-0"
                      disabled={expensesPage === 0}
                      onClick={() => setExpensesPage(p => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    {Array.from({ length: expensesTotalPages }, (_, i) => (
                      <Button
                        key={i}
                        variant={i === expensesPage ? 'default' : 'ghost'}
                        size="sm"
                        className="h-7 min-w-7 p-0 text-xs"
                        onClick={() => setExpensesPage(i)}
                      >
                        {i + 1}
                      </Button>
                    ))}
                    <Button
                      variant="ghost" size="sm" className="h-7 w-7 p-0"
                      disabled={expensesPage >= expensesTotalPages - 1}
                      onClick={() => setExpensesPage(p => p + 1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Budgets Tab */}
          <TabsContent value="budgets">
            {budgetsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <SkeletonCard /><SkeletonCard /><SkeletonCard />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {EXPENSE_CATEGORIES.map(cat => {
                  const Icon = CATEGORY_ICONS[cat]
                  const bgColor = CATEGORY_BG_COLORS[cat]
                  const budget = budgetByCategory(cat)
                  return (
                    <Card key={cat} className="overflow-hidden">
                      <CardContent className="p-5 space-y-3">
                        <div className="flex items-center gap-3">
                          <div className={cn('flex items-center justify-center w-10 h-10 rounded-lg', bgColor)}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{EXPENSE_CATEGORY_LABELS[cat]}</p>
                            {budget ? (
                              <p className="text-xs text-muted-foreground">
                                {formatDate(budget.periodStart)} – {formatDate(budget.periodEnd)}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground">No budget set</p>
                            )}
                          </div>
                          {isAdmin && (
                            <Button
                              variant="ghost" size="sm" className="h-7 text-xs"
                              onClick={() => budget ? openEditBudget(budget) : openCreateBudget(cat)}
                            >
                              {budget ? 'Edit' : 'Set Budget'}
                            </Button>
                          )}
                        </div>
                        {budget ? (
                          <>
                            <div className="space-y-1">
                              <Progress value={budget.utilizationPercent}>
                                <ProgressTrack className={cn(
                                  budget.utilizationPercent >= 100 ? 'bg-red-100' :
                                  budget.utilizationPercent >= 80 ? 'bg-amber-100' : ''
                                )}>
                                  <ProgressIndicator className={cn(
                                    budget.utilizationPercent >= 100 ? 'bg-red-500' :
                                    budget.utilizationPercent >= 80 ? 'bg-amber-500' :
                                    'bg-emerald-500'
                                  )} />
                                </ProgressTrack>
                              </Progress>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                              <div>
                                <p className="text-[11px] text-muted-foreground">Allocated</p>
                                <p className="text-xs font-medium tabular-nums">{formatCurrency(budget.allocatedAmount)}</p>
                              </div>
                              <div>
                                <p className="text-[11px] text-muted-foreground">Spent</p>
                                <p className="text-xs font-medium tabular-nums">{formatCurrency(budget.spentAmount)}</p>
                              </div>
                              <div>
                                <p className="text-[11px] text-muted-foreground">Remaining</p>
                                <p className="text-xs font-medium tabular-nums">{formatCurrency(budget.remainingAmount)}</p>
                              </div>
                            </div>
                            <div className="text-center">
                              <span className={cn(
                                'text-xs font-medium',
                                budget.utilizationPercent >= 100 ? 'text-red-600' :
                                budget.utilizationPercent >= 80 ? 'text-amber-600' :
                                'text-emerald-600'
                              )}>
                                {budget.utilizationPercent.toFixed(1)}% utilized
                              </span>
                            </div>
                          </>
                        ) : (
                          <p className="text-xs text-muted-foreground text-center py-2">
                            No budget allocated for this category
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Expense Dialog */}
      <Dialog open={mode === 'create' && currentTab === 'expenses'} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Expense</DialogTitle>
            <DialogDescription>Submit a new expense entry</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Category *</Label>
              <Select
                value={createForm.category}
                onValueChange={(v) => setCreateForm({ ...createForm, category: v as ExpenseCategory })}
              >
                <SelectTrigger className="w-full h-8 text-sm">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Amount (LKR) *</Label>
                <Input
                  type="number" min="0" step="0.01"
                  value={createForm.amount}
                  onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                  placeholder="0.00"
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Date *</Label>
                <Input
                  type="date"
                  value={createForm.dateIncurred}
                  onChange={(e) => setCreateForm({ ...createForm, dateIncurred: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Description *</Label>
              <Textarea
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                placeholder="Explain this expense..."
                className="min-h-[80px] text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Receipt (optional)</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => document.getElementById('receipt-upload')?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {receiptFile ? 'Change File' : 'Upload Receipt'}
                </Button>
                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.xlsx"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                />
                {receiptFile && (
                  <>
                    <span className="text-xs text-muted-foreground truncate max-w-[150px]">{receiptFile.name}</span>
                    <button type="button" onClick={() => setReceiptFile(null)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={closeModal}>Cancel</Button>
              <Button type="submit" size="sm" disabled={creating}>
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Expense Dialog */}
      <Dialog open={mode === 'view' && !!selectedExpense} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Expense Details</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : selectedExpense ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Category</p>
                  <Badge variant="outline" className={cn('mt-1 font-normal', CATEGORY_COLORS[selectedExpense.category])}>
                    {EXPENSE_CATEGORY_LABELS[selectedExpense.category]}
                  </Badge>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Status</p>
                  <Badge variant={getStatusVariant(selectedExpense.status)} className="mt-1 capitalize">
                    {selectedExpense.status.toLowerCase()}
                  </Badge>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Amount</p>
                  <p className="text-sm font-medium mt-1">{formatCurrency(selectedExpense.amount)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Date Incurred</p>
                  <p className="text-sm mt-1">{formatDate(selectedExpense.dateIncurred)}</p>
                </div>
              </div>

              <Separator />

              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Description</p>
                <p className="text-sm mt-1">{selectedExpense.description}</p>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Submitted By</p>
                  <p className="text-sm mt-1">{selectedExpense.createdByName}</p>
                  <p className="text-xs text-muted-foreground">{selectedExpense.createdByEmail}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Submitted On</p>
                  <p className="text-sm mt-1">{formatDate(selectedExpense.createdAt)}</p>
                </div>
              </div>

              {selectedExpense.driverName && (
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Driver</p>
                  <p className="text-sm mt-1">{selectedExpense.driverName}</p>
                </div>
              )}

              {selectedExpense.approvedByName && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Approved/Rejected By</p>
                    <p className="text-sm mt-1">{selectedExpense.approvedByName}</p>
                  </div>
                  {selectedExpense.approvedAt && (
                    <div>
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Action Date</p>
                      <p className="text-sm mt-1">{formatDate(selectedExpense.approvedAt)}</p>
                    </div>
                  )}
                </div>
              )}

              {selectedExpense.rejectionReason && (
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Rejection Reason</p>
                  <p className="text-sm mt-1 text-red-600">{selectedExpense.rejectionReason}</p>
                </div>
              )}

              {selectedExpense.receiptUrl && (
                <>
                  <Separator />
                  <div>
                    <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">Receipt</p>
                    <a
                      href={selectedExpense.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      View Receipt
                    </a>
                  </div>
                </>
              )}

              {isAdmin && selectedExpense.status === 'PENDING' && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Actions</p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={handleApprove}
                        disabled={actionLoading}
                      >
                        {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => {
                          if (!rejectReason.trim()) {
                            toast.error('Please provide a reason for rejection')
                            return
                          }
                          handleReject()
                        }}
                        disabled={actionLoading || !rejectReason.trim()}
                      >
                        {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                        Reject
                      </Button>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Rejection Reason</Label>
                      <Textarea
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Why is this expense being rejected?"
                        className="min-h-[60px] text-sm"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Create/Edit Budget Dialog */}
      <Dialog open={mode === 'create' && currentTab === 'budgets'} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingBudgetId ? 'Edit Budget' : 'Create Budget'}</DialogTitle>
            <DialogDescription>
              {editingBudgetId ? 'Update the spending limit for this category' : 'Set a spending limit for a category'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Category *</Label>
              <Select
                value={budgetForm.category}
                onValueChange={(v) => setBudgetForm({ ...budgetForm, category: v as ExpenseCategory })}
                disabled={!!editingBudgetId}
              >
                <SelectTrigger className="w-full h-8 text-sm">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Period Start *</Label>
                <Input
                  type="date"
                  value={budgetForm.periodStart}
                  onChange={(e) => setBudgetForm({ ...budgetForm, periodStart: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Period End *</Label>
                <Input
                  type="date"
                  value={budgetForm.periodEnd}
                  onChange={(e) => setBudgetForm({ ...budgetForm, periodEnd: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Allocated Amount (LKR) *</Label>
              <Input
                type="number" min="0" step="0.01"
                value={budgetForm.allocatedAmount}
                onChange={(e) => setBudgetForm({ ...budgetForm, allocatedAmount: e.target.value })}
                placeholder="0.00"
                className="h-8 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={closeModal}>Cancel</Button>
              <Button type="submit" size="sm" disabled={budgetSaving}>
                {budgetSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingBudgetId ? 'Update Budget' : 'Create Budget'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
