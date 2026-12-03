import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { AssistantReply, AssistantSuggestion, PurchasePreview } from '@/services/assistantService'
import buzzSmall from '@/assets/buzz-small.png'
import ReplyCard from './ReplyCard'
import SuggestionChips from './SuggestionChips'

export interface Turn {
  id: number
  question: string
  reply?: AssistantReply
  purchase?: PurchasePreview | null
  error?: string
}

interface Props {
  turns: Turn[]
  starters: AssistantSuggestion[]
  busy: boolean
  onAsk: (question: { text: string } | { id: string; label: string }) => void
  onOpen: (route: string) => void
  onPurchase: (turnId: number, preview: PurchasePreview | null) => void
}

export default function AssistantPanel({ turns, starters, busy, onAsk, onOpen, onPurchase }: Props) {
  const [text, setText] = useState('')
  const reducedMotion = useReducedMotion()
  const latest = useRef<HTMLDivElement>(null)
  const pick = (id: string, label: string) => onAsk({ id, label })

  const count = turns.length

  useEffect(() => {
    // Show the new question at the top, so a long guide is read from its first step.
    latest.current?.scrollIntoView({ block: 'start' })
  }, [count, busy])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim() || busy) return
    onAsk({ text: text.trim() })
    setText('')
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4" aria-live="polite">
        {turns.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center py-4 text-center">
            {reducedMotion
              ? <img src={buzzSmall} alt="" className="h-40 object-contain" />
              : <video src="/buzz-wave.webm" poster={buzzSmall} autoPlay muted playsInline aria-hidden="true" className="h-40 w-40 object-contain" />}
            <h3 className="mt-3 text-base font-semibold text-foreground">Hi, I am Mr. Buzz</h3>
            <p className="mt-1 text-sm text-muted-foreground">Ask about your business, find a page, or learn how something is done.</p>
            <SuggestionChips suggestions={starters} onPick={pick} disabled={busy} className="mt-4 justify-center" />
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {turns.map((turn, i) => (
              <div key={turn.id} ref={i === turns.length - 1 ? latest : undefined} className="space-y-3">
                <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground break-words">{turn.question}</p>
                {turn.reply && (
                  <ReplyCard reply={turn.reply} purchase={turn.purchase ?? null} onPurchase={preview => onPurchase(turn.id, preview)}
                    onOpen={onOpen} onPick={pick} disabled={busy} />
                )}
                {turn.error && <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{turn.error}</p>}
                {!turn.reply && !turn.error && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Looking" />}
              </div>
            ))}
          </div>
        )}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-border p-3">
        <Input value={text} onChange={e => setText(e.target.value)} maxLength={300} autoFocus
          aria-label="Ask Mr. Buzz" placeholder="Where is… or how do I…" />
        <Button type="submit" variant="outline" disabled={busy || !text.trim()}>Send</Button>
      </form>
    </>
  )
}
