import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { ActionPreview, AssistantReply, Choice } from '@/services/assistantService'
import BeeMascot from './BeeMascot'
import type { FormState } from './forms/types'
import MissedButton from './MissedButton'
import ReplyMessage from './ReplyMessage'

export interface Turn {
  id: number
  question: string
  /** The message behind a picked choice; `question` then holds the choice's label. */
  said?: string
  /** A reply still being written. */
  partial?: string
  reply?: AssistantReply
  /** How far the form in this reply has got. */
  form?: FormState
  error?: string
}

interface Props {
  turns: Turn[]
  busy: boolean
  onSend: (message: string, choice?: Choice) => void
  onOpen: (route: string) => void
  onAction: (turnId: number, action: ActionPreview) => void
  onForm: (turnId: number, form: FormState) => void
}

/** What he is most often wanted for, so nobody has to guess what to type. */
const STARTERS = [
  { label: 'Add a customer', message: 'add a customer' },
  { label: 'Place an order', message: 'place an order' },
  { label: "Today's sales", message: 'show my sales today' },
  { label: 'Assign orders to a trip', message: 'assign orders to a trip' },
]

export default function AssistantPanel({ turns, busy, onSend, onOpen, onAction, onForm }: Props) {
  const [text, setText] = useState('')
  const latest = useRef<HTMLDivElement>(null)
  const count = turns.length
  const end = useRef<HTMLDivElement>(null)
  const partial = turns[count - 1]?.partial

  useEffect(() => {
    // Show the newest message at the top, so a long answer is read from its start.
    latest.current?.scrollIntoView({ block: 'start' })
  }, [count, busy])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [partial])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim() || busy) return
    onSend(text.trim())
    setText('')
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4" aria-live="polite">
        {turns.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center py-4 text-center">
            <BeeMascot className="h-40" />
            <h3 className="mt-3 text-base font-semibold text-foreground">Hi, I am Mr. Buzz</h3>
            <p className="mt-1 text-sm text-muted-foreground">Chat with me about anything, or tell me what you want to do.</p>
            <div role="group" aria-label="Things to try" className="mt-4 flex max-w-sm flex-wrap justify-center gap-2">
              {STARTERS.map(starter => (
                <Button key={starter.message} type="button" variant="outline" size="sm" disabled={busy} onClick={() => onSend(starter.message)}>
                  {starter.label}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {turns.map((turn, i) => (
              <div key={turn.id} ref={i === turns.length - 1 ? latest : undefined} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line break-words rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground">{turn.question}</p>
                {turn.reply && <ReplyMessage reply={turn.reply} onOpen={onOpen} onAction={action => onAction(turn.id, action)}
                  form={turn.form} onForm={form => onForm(turn.id, form)}
                  made={turns.slice(0, i).flatMap(t => (t.reply?.form && t.form?.result?.made ? [{ form: t.reply.form, record: t.form.result.made }] : []))}
                  // Only the newest question can still be answered.
                  onChoose={i === turns.length - 1 && !busy ? choice => onSend(turn.said ?? turn.question, choice) : undefined} />}
                {/* Not under tasks and forms: those were started on purpose. */}
                {turn.reply && !turn.reply.task && turn.reply.kind !== 'TASK' && turn.reply.kind !== 'FORM'
                  && <MissedButton question={turn.said ?? turn.question} reply={turn.reply} />}
                {turn.error && <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{turn.error}</p>}
                {!turn.reply && !turn.error && (turn.partial
                  ? (
                    <div aria-busy="true" className="mr-auto w-fit max-w-[92%] space-y-2 rounded-xl bg-muted px-3 py-2 text-sm text-foreground">
                      <p className="whitespace-pre-line break-words">{turn.partial}</p>
                      <p className="text-xs text-muted-foreground">General AI answer, not from Ebee. It can be wrong.</p>
                    </div>
                  )
                  : (
                    <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                      <BeeMascot head mood="thinking" className="h-9" />
                      Thinking…
                    </div>
                  ))}
              </div>
            ))}
            <div ref={end} />
          </div>
        )}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-border p-3">
        <Input value={text} onChange={e => setText(e.target.value)} maxLength={1000} autoFocus
          aria-label="Message Mr. Buzz" placeholder="Message Mr. Buzz…" />
        <Button type="submit" size="icon" aria-label="Send" disabled={busy || !text.trim()}>
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </form>
    </>
  )
}
