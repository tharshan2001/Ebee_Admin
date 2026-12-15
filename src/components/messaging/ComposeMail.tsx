import { useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Composer } from '@/components/ui/composer'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
  const [sending, setSending] = useState(false)

  const send = async ({ to, subject, body }: { to: string; subject: string; body: string }) => {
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
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">From info@ebee.lk</p>
          <Composer
            className="max-w-none"
            drafts={[{ id: 'mail', label: 'Mail', subject: draft.subject, body: draft.body }]}
            to={draft.to}
            toEditable
            toPlaceholder="name@example.com (separate several with commas)"
            bodyPlaceholder="Write your message"
            autoFocusBody={!!draft.replyToUid}
            editable={!sending}
            sends={[{ id: 'mail', label: sending ? 'Sending...' : 'Send mail', pending: sending, icon: <Send />, onSend: send }]}
          />
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
