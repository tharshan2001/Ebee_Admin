import { useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/lib/toast'
import { messageService } from '@/services/messageService'

export interface MailDraft {
  to: string
  subject: string
  body: string
  /** Set when answering an inbox mail. */
  replyToUid?: number
}

/** Writes and sends a mail from info@ebee.lk. Mount it only while open, so every use starts from its draft. */
export function ComposeMail({ draft, onClose, onSent }: { draft: MailDraft; onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState(draft.to)
  const [subject, setSubject] = useState(draft.subject)
  const [body, setBody] = useState(draft.body)
  const [sending, setSending] = useState(false)

  const send = async () => {
    setSending(true)
    try {
      const result = await messageService.sendMail({ to: to.trim(), subject: subject.trim(), body, replyToUid: draft.replyToUid })
      if (result.copySaved) toast.success('Mail sent')
      else toast.success('Mail sent, but a copy could not be saved to Sent Mail')
      onSent()
      onClose()
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Couldn't send the mail")
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !sending) onClose() }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{draft.replyToUid ? 'Reply' : 'New mail'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">From info@ebee.lk</p>
          <div className="space-y-1.5">
            <Label htmlFor="mail-to">To</Label>
            <Input id="mail-to" type="text" inputMode="email" autoComplete="off" value={to} onChange={e => setTo(e.target.value)} placeholder="name@example.com (separate several with commas)" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mail-subject">Subject</Label>
            <Input id="mail-subject" value={subject} onChange={e => setSubject(e.target.value)} maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mail-body">Message</Label>
            <Textarea id="mail-body" rows={10} value={body} onChange={e => setBody(e.target.value)} className="resize-none" autoFocus={!!draft.replyToUid} />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
            <Button className="gap-1.5" onClick={send} disabled={sending || !to.trim() || !subject.trim() || !body.trim()}>
              <Send className="size-3.5" /> {sending ? 'Sending...' : 'Send mail'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
