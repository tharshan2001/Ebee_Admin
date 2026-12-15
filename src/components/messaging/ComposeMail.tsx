import { useEffect, useRef, useState } from 'react'
import { Send, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { mailSendLabel } from '@/components/messaging/mailLabels'
import { sendMailWithToast } from '@/lib/mailSend'

/** A new mail, written in a window docked at the bottom right so the list stays in view. It does not block the page. */
export function ComposeMail({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const toRef = useRef<HTMLInputElement>(null)

  useEffect(() => { toRef.current?.focus() }, [])

  const send = async () => {
    setSending(true)
    if (await sendMailWithToast({ to: to.trim(), subject: subject.trim(), body })) {
      onSent()
      onClose()
    } else {
      setSending(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-label="New mail"
      onKeyDown={event => { if (event.key === 'Escape' && !sending) onClose() }}
      className="fixed bottom-0 right-8 z-40 flex w-[440px] flex-col rounded-t-xl border border-b-0 border-border bg-card shadow-lg"
    >
      <div className="flex items-center justify-between rounded-t-xl bg-muted px-4 py-2">
        <p className="text-sm font-semibold">New mail</p>
        <button type="button" aria-label="Close new mail" onClick={onClose} disabled={sending} className="rounded-md p-1 text-muted-foreground hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700">
          <X className="size-4" />
        </button>
      </div>
      <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">From <span className="font-medium text-foreground">{mailSendLabel}</span></p>
      <input
        ref={toRef}
        aria-label="To"
        type="text"
        inputMode="email"
        autoComplete="off"
        value={to}
        onChange={e => setTo(e.target.value)}
        placeholder="To: name@example.com, separate several with commas"
        className="border-b border-border bg-transparent px-4 py-2 text-sm outline-none focus-visible:bg-muted/40"
      />
      <input
        aria-label="Subject"
        value={subject}
        onChange={e => setSubject(e.target.value)}
        maxLength={200}
        placeholder="Subject"
        className="border-b border-border bg-transparent px-4 py-2 text-sm outline-none focus-visible:bg-muted/40"
      />
      <textarea
        aria-label="Message"
        value={body}
        onChange={e => setBody(e.target.value)}
        rows={10}
        className="resize-none bg-transparent px-4 py-3 text-sm outline-none"
      />
      <div className="flex items-center gap-2 px-4 py-3">
        <Button className="gap-1.5" onClick={send} disabled={sending || !to.trim() || !subject.trim() || !body.trim()}>
          <Send className="size-3.5" /> {sending ? 'Sending...' : 'Send'}
        </Button>
        <span className="flex-1" />
        <button type="button" aria-label="Discard draft" title="Discard draft" onClick={onClose} disabled={sending} className="rounded-md p-2 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700">
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  )
}
