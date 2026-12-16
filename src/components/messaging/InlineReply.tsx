import { useState } from 'react'
import { Send, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { mailSendLabel } from '@/components/messaging/mailLabels'
import { sendMailWithToast } from '@/lib/mailSend'
import type { InboxMail } from '@/types/messaging'

const quote = (mail: InboxMail, when: string) => {
  const lines = (mail.text ?? '').trim().split('\n').map(line => `> ${line}`).join('\n')
  return `\n\nOn ${when}, ${mail.fromName || mail.fromEmail} wrote:\n${lines}`
}

/** Answers an inbox mail right under it, so the original stays in view. */
export function InlineReply({ mail, when, onClose, onSent }: { mail: InboxMail; when: string; onClose: () => void; onSent: () => void }) {
  const [body, setBody] = useState(() => quote(mail, when))
  const [sending, setSending] = useState(false)
  const subject = /^re:/i.test(mail.subject ?? '') ? mail.subject ?? '' : `Re: ${mail.subject ?? ''}`

  const send = async () => {
    setSending(true)
    if (await sendMailWithToast({ to: mail.fromEmail ?? '', subject: subject.trim(), body, replyToUid: mail.uid })) {
      onSent()
      onClose()
    } else {
      setSending(false)
    }
  }

  return (
    <div role="group" aria-label="Reply" onKeyDown={event => { if (event.key === 'Escape' && !sending) onClose() }} className="rounded-xl border border-border">
      <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
        To <span className="font-medium text-foreground">{mail.fromName ? `${mail.fromName} <${mail.fromEmail}>` : mail.fromEmail}</span>
        {' · '}{subject}
      </p>
      <textarea
        aria-label="Reply message"
        autoFocus
        value={body}
        onChange={e => setBody(e.target.value)}
        onFocus={e => e.currentTarget.setSelectionRange(0, 0)}
        rows={8}
        className="block w-full resize-none bg-transparent px-4 py-3 text-sm outline-none"
      />
      <div className="flex items-center gap-2 border-t border-border px-3 py-2">
        <Button className="gap-1.5" onClick={send} disabled={sending || !body.trim()}>
          <Send className="size-3.5" /> {sending ? 'Sending...' : 'Send'}
        </Button>
        <span className="flex-1 text-xs text-muted-foreground">From {mailSendLabel}</span>
        <button type="button" aria-label="Discard draft" title="Discard draft" onClick={onClose} disabled={sending} className="rounded-md p-2 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700">
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  )
}
