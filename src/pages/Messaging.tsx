import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import {
  MessageSquare,
  Send,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Users,
  UserCheck,
  Phone,
  Clock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { messageService } from '@/services/messageService'
import { agentService } from '@/services/agentService'
import { customerService } from '@/services/customerService'
import type {
  TargetType,
  MessageSummary,
  MessageDetail,
  ManualRecipientEntry,
} from '@/types/messaging'
import type { AgentResponse } from '@/services/agentService'
import type { CustomerResponse } from '@/services/customerService'

const ITEMS_PER_PAGE = 10
const RECIPIENTS_PER_PAGE = 10

const targetTypeLabels: Record<TargetType, string> = {
  ALL_AGENTS: 'All Agents',
  ALL_CUSTOMERS: 'All Customers',
  SELECTED_AGENTS: 'Selected Agents',
  SELECTED_CUSTOMERS: 'Selected Customers',
  MANUAL_ENTRY: 'Manual Entry',
}

const targetIcons: Record<TargetType, { icon: typeof Users; label: string; bg: string; text: string }> = {
  ALL_AGENTS: { icon: Users, label: 'All Agents', bg: 'bg-emerald-500/10', text: 'text-emerald-600' },
  ALL_CUSTOMERS: { icon: Users, label: 'All Customers', bg: 'bg-blue-500/10', text: 'text-blue-600' },
  SELECTED_AGENTS: { icon: UserCheck, label: 'Selected Agents', bg: 'bg-purple-500/10', text: 'text-purple-600' },
  SELECTED_CUSTOMERS: { icon: UserCheck, label: 'Selected Customers', bg: 'bg-indigo-500/10', text: 'text-indigo-600' },
  MANUAL_ENTRY: { icon: Phone, label: 'Manual Entry', bg: 'bg-amber-500/10', text: 'text-amber-600' },
}

export default function Messaging() {

  // --- View state ---
  const [view, setView] = useState<'list' | 'detail'>('list')
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null)

  // --- Sent messages list ---
  const [messages, setMessages] = useState<MessageSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)

  // --- New message dialog ---
  const [showNewMessage, setShowNewMessage] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [targetType, setTargetType] = useState<TargetType>('ALL_AGENTS')
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([])
  const [recipientSearch, setRecipientSearch] = useState('')
  const [manualRecipients, setManualRecipients] = useState<ManualRecipientEntry[]>([])
  const [sending, setSending] = useState(false)

  // --- Recipient options ---
  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [customers, setCustomers] = useState<CustomerResponse[]>([])
  const [loadingOptions, setLoadingOptions] = useState(false)

  // --- Message detail ---
  const [detail, setDetail] = useState<MessageDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailPage, setDetailPage] = useState(0)

  // --- Load sent messages ---
  const loadMessages = async (p = page) => {
    setLoading(true)
    try {
      const data = await messageService.getSent(p, ITEMS_PER_PAGE)
      setMessages(data.content)
      setTotalPages(data.totalPages)
      setTotalElements(data.totalElements)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load messages')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadMessages() }, [])

  // --- Load recipient options ---
  const loadOptions = async () => {
    setLoadingOptions(true)
    try {
      const [agentData, customerData] = await Promise.all([
        agentService.getAllAgents(),
        customerService.getAllCustomers(),
      ])
      setAgents(agentData)
      setCustomers(customerData)
    } catch {
      // silent
    } finally {
      setLoadingOptions(false)
    }
  }

  // --- Open new message dialog ---
  const openNewMessage = () => {
    setSubject('')
    setBody('')
    setTargetType('ALL_AGENTS')
    setSelectedRecipientIds([])
    setRecipientSearch('')
    setManualRecipients([])
    loadOptions()
    setShowNewMessage(true)
  }

  // --- Toggle recipient selection ---
  const toggleRecipient = (id: string) => {
    setSelectedRecipientIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  // --- Send message ---
  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) return
    if (targetType.startsWith('SELECTED_') && selectedRecipientIds.length === 0) {
      toast.error('Please select at least one recipient')
      return
    }
    if (targetType === 'MANUAL_ENTRY') {
      const valid = manualRecipients.filter(r => r.phoneNumber.trim())
      if (valid.length === 0) {
        toast.error('Please add at least one recipient with a phone number')
        return
      }
    }
    setSending(true)
    try {
      await messageService.send({
        subject: subject.trim(),
        body: body.trim(),
        targetType,
        ...(targetType.startsWith('SELECTED_') && { recipientIds: selectedRecipientIds }),
        ...(targetType === 'MANUAL_ENTRY' && {
          manualRecipients: manualRecipients.filter(r => r.phoneNumber.trim()),
        }),
      })
      toast.success('Message sent successfully')
      setShowNewMessage(false)
      loadMessages(0)
      setPage(0)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  // --- View message detail ---
  const viewDetail = async (id: string) => {
    setSelectedMessageId(id)
    setDetailPage(0)
    setDetailLoading(true)
    setView('detail')
    try {
      const data = await messageService.getDetail(id, 0, RECIPIENTS_PER_PAGE)
      setDetail(data)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load message')
      setView('list')
    } finally {
      setDetailLoading(false)
    }
  }

  // --- Load more recipients ---
  const loadMoreRecipients = async (newPage: number) => {
    if (!selectedMessageId) return
    setDetailPage(newPage)
    setDetailLoading(true)
    try {
      const data = await messageService.getDetail(selectedMessageId, newPage, RECIPIENTS_PER_PAGE)
      setDetail(data)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load recipients')
    } finally {
      setDetailLoading(false)
    }
  }

  // --- Back to list ---
  const backToList = () => {
    setView('list')
    setSelectedMessageId(null)
    setDetail(null)
  }

  // --- Get page numbers ---
  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 5) {
      for (let i = 0; i < totalPages; i++) pages.push(i)
    } else {
      pages.push(0)
      if (page > 2) pages.push('...')
      const start = Math.max(1, page - 1)
      const end = Math.min(totalPages - 1, page + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (page < totalPages - 3) pages.push('...')
      pages.push(totalPages - 1)
    }
    return pages
  }

  // --- Filtered options for recipient picker ---
  const filteredOptions = targetType === 'SELECTED_AGENTS'
    ? agents.filter(a =>
        a.fullName.toLowerCase().includes(recipientSearch.toLowerCase()) ||
        a.agentCode.toLowerCase().includes(recipientSearch.toLowerCase())
      )
    : targetType === 'SELECTED_CUSTOMERS'
    ? customers.filter(c =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(recipientSearch.toLowerCase()) ||
        c.phoneNumber.includes(recipientSearch)
      )
    : []

  // ==============================
  // Sent Messages List View
  // ==============================
  if (view === 'list') {
    return (
      <div className="flex flex-col h-full overflow-hidden gap-4">
        <div className="shrink-0 flex items-center justify-end">
          <Button size="sm" className="gap-1.5 h-8" onClick={openNewMessage}>
            <Send className="h-3.5 w-3.5" /> New Message
          </Button>
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-surface p-2">
                <Send className="h-5 w-5 text-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Sent</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{totalElements}</p>
              </div>
            </CardContent>
          </Card>
          </motion.div>
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Recipients (this page)</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{messages.reduce((s, m) => s + m.totalRecipients, 0)}</p>
              </div>
            </CardContent>
          </Card>
          </motion.div>
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-brand-green/10 p-2">
                <MessageSquare className="h-5 w-5 text-brand-green-deep" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Unique Targets</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{new Set(messages.map(m => m.targetType)).size}</p>
              </div>
            </CardContent>
          </Card>
          </motion.div>
        </motion.div>

        <div className="flex-1 overflow-y-auto min-h-0">
          <Card className="border-0 overflow-visible"><CardContent className="p-0">
            <Table>
              <TableHeader>
                <motion.tr>
                  <TableHead>Subject</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead className="text-right">Recipients</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead className="text-right w-16">Action</TableHead>
                </motion.tr>
              </TableHeader>
              <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                {loading ? (
                  <motion.tr variants={staggerItem} className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">Loading messages...</TableCell>
                  </motion.tr>
                ) : messages.length === 0 ? (
                  <motion.tr variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={5}>
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <MessageSquare className="h-8 w-8 text-muted-foreground/40 mb-2" />
                        <p className="text-sm text-muted-foreground">No messages sent yet</p>
                        <Button variant="outline" size="sm" className="mt-3" onClick={openNewMessage}>
                          Send your first message
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                ) : (
                  messages.map((msg) => {
                    const TI = targetIcons[msg.targetType]
                    return (
                    <motion.tr key={msg.id} variants={staggerItem} className="group cursor-pointer border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50" onClick={() => viewDetail(msg.id)}>
                      <TableCell className="font-medium text-foreground">{msg.subject}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                          <TI.icon className={`h-3 w-3 ${TI.text}`} />
                          {TI.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary" className="tabular-nums font-medium">{msg.totalRecipients}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground" title={new Date(msg.sentAt).toLocaleString()}>
                        {formatDistanceToNow(new Date(msg.sentAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm" onClick={(e) => { e.stopPropagation(); viewDetail(msg.id) }}>
                            <ChevronRight className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                    )
                  })
                )}
              </motion.tbody>
            </Table>
          </CardContent></Card>
        </div>

        {totalElements > 0 && (
          <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
            <p>
              Showing {page * ITEMS_PER_PAGE + 1}&ndash;
              {Math.min((page + 1) * ITEMS_PER_PAGE, totalElements)} of {totalElements}
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => { const p = page - 1; setPage(p); loadMessages(p) }} disabled={page === 0} className="h-8">
                  <ChevronLeft className="size-4" /> Previous
                </Button>
                {getPageNumbers().map((p, i) =>
                  typeof p === 'string' ? (
                    <span key={`e${i}`} className="px-1">...</span>
                  ) : (
                    <Button key={p} variant={p === page ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => { setPage(p); loadMessages(p) }}>
                      {p + 1}
                    </Button>
                  )
                )}
                <Button variant="outline" size="sm" onClick={() => { const p = page + 1; setPage(p); loadMessages(p) }} disabled={page >= totalPages - 1} className="h-8">
                  Next <ChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        )}

        {/* New Message Dialog */}
        <Dialog open={showNewMessage} onOpenChange={(open) => { if (!open) setShowNewMessage(false) }}>
          <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New Message</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Target *</Label>
                <Select value={targetType} onValueChange={(v) => { setTargetType(v as TargetType); setSelectedRecipientIds([]); setManualRecipients([]) }}>
                  <SelectTrigger>
                    <SelectValue>
                      {(value: string) => targetTypeLabels[value as TargetType] || value || 'Select target...'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL_AGENTS">All Agents</SelectItem>
                    <SelectItem value="ALL_CUSTOMERS">All Customers</SelectItem>
                    <SelectItem value="SELECTED_AGENTS">Selected Agents</SelectItem>
                    <SelectItem value="SELECTED_CUSTOMERS">Selected Customers</SelectItem>
                    <SelectItem value="MANUAL_ENTRY">Manual Entry</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(targetType === 'SELECTED_AGENTS' || targetType === 'SELECTED_CUSTOMERS') && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Select {targetType === 'SELECTED_AGENTS' ? 'Agents' : 'Customers'} *
                    {selectedRecipientIds.length > 0 && (
                      <span className="ml-1 text-muted-foreground">({selectedRecipientIds.length} selected)</span>
                    )}
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      value={recipientSearch}
                      onChange={(e) => setRecipientSearch(e.target.value)}
                      placeholder="Search..."
                      className="pl-8 h-8 text-sm"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                    {loadingOptions ? (
                      <p className="text-xs text-muted-foreground p-3">Loading...</p>
                    ) : filteredOptions.length === 0 ? (
                      <p className="text-xs text-muted-foreground p-3">No matches found</p>
                    ) : (
                      filteredOptions.map((item: any) => {
                        const id = item.id
                        const label = targetType === 'SELECTED_AGENTS'
                          ? `${item.fullName} (${item.agentCode})`
                          : `${item.firstName} ${item.lastName}`
                        const phone = item.phoneNumber || ''
                        const isSelected = selectedRecipientIds.includes(id)
                        return (
                          <label
                            key={id}
                            className={cn(
                              'flex items-center gap-2 px-3 py-2 text-sm cursor-pointer transition-colors',
                              isSelected ? 'bg-brand-green/10' : 'hover:bg-muted'
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRecipient(id)}
                              className="accent-brand-green"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="truncate">{label}</p>
                              {phone && <p className="text-xs text-muted-foreground truncate">{phone}</p>}
                            </div>
                          </label>
                        )
                      })
                    )}
                  </div>
                </div>
              )}

              {targetType === 'MANUAL_ENTRY' && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Recipients *
                    {manualRecipients.length > 0 && (
                      <span className="ml-1 text-muted-foreground">({manualRecipients.length} added)</span>
                    )}
                  </Label>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {manualRecipients.map((r, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 border border-border rounded-lg">
                        <div className="flex-1 space-y-1.5">
                          <Input
                            value={r.phoneNumber}
                            onChange={(e) => {
                              const next = [...manualRecipients]
                              next[i] = { ...next[i], phoneNumber: e.target.value }
                              setManualRecipients(next)
                            }}
                            placeholder="Phone number *"
                            className="h-8 text-sm"
                          />
                          <div className="flex gap-2">
                            <Input
                              value={r.name || ''}
                              onChange={(e) => {
                                const next = [...manualRecipients]
                                next[i] = { ...next[i], name: e.target.value }
                                setManualRecipients(next)
                              }}
                              placeholder="Name (optional)"
                              className="h-8 text-sm flex-1"
                            />
                            <Input
                              value={r.email || ''}
                              onChange={(e) => {
                                const next = [...manualRecipients]
                                next[i] = { ...next[i], email: e.target.value }
                                setManualRecipients(next)
                              }}
                              placeholder="Email (optional)"
                              className="h-8 text-sm flex-1"
                            />
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="mt-1 size-7 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setManualRecipients(prev => prev.filter((_, j) => j !== i))}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 w-full"
                    onClick={() => setManualRecipients(prev => [...prev, { phoneNumber: '', name: '', email: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Recipient
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Subject *</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Message subject"
                  className="h-8 text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Body *</Label>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Message body text"
                  rows={5}
                  className="text-sm resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" size="sm" onClick={() => setShowNewMessage(false)}>
                  Cancel
                </Button>
                <Button size="sm" className="gap-1.5" onClick={handleSend} disabled={sending || !subject.trim() || !body.trim()}>
                  <Send className="h-3.5 w-3.5" />
                  {sending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  // ==============================
  // Message Detail View
  // ==============================
  const totalRecipientPages = detail ? Math.ceil(detail.totalRecipients / RECIPIENTS_PER_PAGE) : 0

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={backToList} className="-ml-2">
            <ArrowLeft className="size-4 mr-1" /> All Messages
          </Button>
          <div className="text-sm font-semibold truncate">{detail?.subject}</div>
        </div>
      </div>

      {detailLoading && !detail ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading message...</div>
      ) : detail ? (
        <>
          <div className="shrink-0 py-4 space-y-3 border-b border-border">
            <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <motion.div variants={staggerItem}>
              <Card>
                <CardContent className="p-3 flex items-center gap-2.5">
                  <div className="rounded-lg bg-surface p-1.5">
                    {(() => { const TI = targetIcons[detail.targetType]; return <TI.icon className={`h-4 w-4 ${TI.text}`} /> })()}
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Target</p>
                    <p className="text-sm font-medium">{targetTypeLabels[detail.targetType]}</p>
                  </div>
                </CardContent>
              </Card>
              </motion.div>
              <motion.div variants={staggerItem}>
              <Card>
                <CardContent className="p-3 flex items-center gap-2.5">
                  <div className="rounded-lg bg-surface p-1.5">
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Recipients</p>
                    <p className="text-sm font-medium tabular-nums">{detail.totalRecipients}</p>
                  </div>
                </CardContent>
              </Card>
              </motion.div>
              <motion.div variants={staggerItem}>
              <Card>
                <CardContent className="p-3 flex items-center gap-2.5">
                  <div className="rounded-lg bg-emerald-500/10 p-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">SMS Delivered</p>
                    <p className="text-sm font-medium tabular-nums">{detail.recipients.filter(r => r.sentSms).length} / {detail.recipients.length}</p>
                  </div>
                </CardContent>
              </Card>
              </motion.div>
              <motion.div variants={staggerItem}>
              <Card>
                <CardContent className="p-3 flex items-center gap-2.5">
                  <div className="rounded-lg bg-blue-500/10 p-1.5">
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Email Delivered</p>
                    <p className="text-sm font-medium tabular-nums">{detail.recipients.filter(r => r.sentEmail).length} / {detail.recipients.length}</p>
                  </div>
                </CardContent>
              </Card>
              </motion.div>
            </motion.div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span title={new Date(detail.sentAt).toLocaleString()}>
                Sent {formatDistanceToNow(new Date(detail.sentAt), { addSuffix: true })}
              </span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Body</p>
              <p className="text-sm bg-muted rounded-lg p-3 whitespace-pre-wrap">{detail.body}</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            <Card className="border-0 overflow-visible"><CardContent className="p-0">
              <Table>
                <TableHeader>
                  <motion.tr>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-center">SMS</TableHead>
                    <TableHead className="text-center">Email</TableHead>
                  </motion.tr>
                </TableHeader>
                <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                  {detail.recipients.length === 0 ? (
                    <motion.tr variants={staggerItem} className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No recipients found</TableCell>
                    </motion.tr>
                  ) : (
                    detail.recipients.map((r) => (
                      <motion.tr key={r.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {r.recipientType === 'AGENT' ? 'Agent' : r.recipientType === 'CUSTOMER' ? 'Customer' : 'Manual'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            {r.email && <span className="text-xs">{r.email}</span>}
                            {r.phoneNumber && <span className="text-xs text-muted-foreground">{r.phoneNumber}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {r.sentSms ? (
                            <CheckCircle2 className="inline-block h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="inline-block h-4 w-4 text-muted-foreground/50" />
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {r.sentEmail ? (
                            <CheckCircle2 className="inline-block h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="inline-block h-4 w-4 text-muted-foreground/50" />
                          )}
                        </TableCell>
                    </motion.tr>
                  )))}
                </motion.tbody>
              </Table>
            </CardContent></Card>
          </div>

          {detail.totalRecipients > RECIPIENTS_PER_PAGE && (
            <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
              <p>
                Showing {detailPage * RECIPIENTS_PER_PAGE + 1}&ndash;
                {Math.min((detailPage + 1) * RECIPIENTS_PER_PAGE, detail.totalRecipients)} of {detail.totalRecipients}
              </p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => loadMoreRecipients(detailPage - 1)} disabled={detailPage === 0} className="h-8">
                  <ChevronLeft className="size-4" /> Previous
                </Button>
                {Array.from({ length: totalRecipientPages }).map((_, i) => (
                  <Button key={i} variant={i === detailPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => loadMoreRecipients(i)}>
                    {i + 1}
                  </Button>
                ))}
                <Button variant="outline" size="sm" onClick={() => loadMoreRecipients(detailPage + 1)} disabled={detailPage >= totalRecipientPages - 1} className="h-8">
                  Next <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
