import { isoDay } from '@/lib/date'
import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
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
import { Loader2 } from 'lucide-react'
import { XIcon, Trash2Icon } from '@animateicons/react/lucide'
import { toast } from '@/lib/toast'
import { reminderService } from '@/services/reminderService'
import type { Reminder, CreateReminderRequest, ReminderPriority } from '@/types/reminder'

interface ReminderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reminder?: Reminder | null
  initialDate?: string
  onSaved: () => void
}

export default function ReminderDialog({ open, onOpenChange, reminder, initialDate, onSaved }: ReminderDialogProps) {
  const isEdit = !!reminder
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const today = () => isoDay()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [reminderDate, setReminderDate] = useState(initialDate || today())
  const [reminderTime, setReminderTime] = useState('')
  const [priority, setPriority] = useState<ReminderPriority>('MEDIUM')
  const [category, setCategory] = useState('')
  const [sendEmail, setSendEmail] = useState(false)
  const [sendSms, setSendSms] = useState(false)

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (open) {
      if (reminder) {
        setTitle(reminder.title)
        setDescription(reminder.description || '')
        setReminderDate(reminder.reminderDate)
        setReminderTime(reminder.reminderTime?.slice(0, 5) || '')
        setPriority(reminder.priority)
        setCategory(reminder.category || '')
        setSendEmail(reminder.sendEmail)
        setSendSms(reminder.sendSms)
      } else {
        setTitle('')
        setDescription('')
        setReminderDate(initialDate || today())
        setReminderTime('')
        setPriority('MEDIUM')
        setCategory('')
        setSendEmail(false)
        setSendSms(false)
      }
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, reminder, initialDate])

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Title required')
      return
    }
    if (!reminderDate) {
      toast.error('Date required')
      return
    }

    setSaving(true)
    try {
      const data: CreateReminderRequest = {
        title: title.trim(),
        description: description.trim() || undefined,
        reminderDate,
        reminderTime: reminderTime ? `${reminderTime}:00` : undefined,
        priority,
        category: category.trim() || undefined,
        sendEmail,
        sendSms,
      }

      if (isEdit) {
        await reminderService.updateReminder(reminder.id, data)
        toast.success('Reminder updated')
      } else {
        await reminderService.createReminder(data)
        toast.success('Reminder created')
      }
      onOpenChange(false)
      onSaved()
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined
      toast.error(msg || "Couldn't save reminder")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!reminder) return
    setDeleting(true)
    try {
      await reminderService.deleteReminder(reminder.id)
      toast.success('Reminder deleted')
      onOpenChange(false)
      onSaved()
    } catch {
      toast.error("Couldn't delete reminder")
    } finally {
      setDeleting(false)
    }
  }

  const handleComplete = async () => {
    if (!reminder) return
    setSaving(true)
    try {
      await reminderService.completeReminder(reminder.id)
      toast.success('Reminder completed')
      onOpenChange(false)
      onSaved()
    } catch {
      toast.error("Couldn't complete reminder")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
        <div className="flex items-center justify-between px-10 py-6 border-b border-border">
          <div>
            <DialogTitle>
              {isEdit ? 'Edit Reminder' : 'New Reminder'}
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isEdit ? 'Update or complete this reminder' : 'Add a new reminder'}
            </p>
          </div>
          <Button aria-label="Close" variant="ghost" size="icon" className="size-7" onClick={() => onOpenChange(false)}>
            <XIcon className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-10 py-6 space-y-6">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input aria-label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Reminder title"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input aria-label="Date"
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Time</Label>
              <Input aria-label="Time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as ReminderPriority)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. meeting"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-6 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-charcoal"
              />
              <span className="text-foreground">Send Email</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sendSms}
                onChange={(e) => setSendSms(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-charcoal"
              />
              <span className="text-foreground">Send SMS</span>
            </label>
          </div>
        </div>

        <DialogFooter className="px-10 py-6">
          {isEdit && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
              className="mr-auto"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2Icon className="h-3.5 w-3.5" />}
              Delete
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {isEdit && reminder?.status === 'PENDING' && (
            <Button variant="accent" size="sm" onClick={handleComplete} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Complete
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
