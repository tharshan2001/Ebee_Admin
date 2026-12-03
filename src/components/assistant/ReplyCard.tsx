import { ArrowRight } from 'lucide-react'
import type { AssistantReply } from '@/services/assistantService'
import SuggestionChips from './SuggestionChips'

/** Guide steps mark button and field names as **bold**; nothing else is interpreted. */
function Emphasised({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part))
}

interface Props {
  reply: AssistantReply
  onOpen: (route: string) => void
  onPick: (id: string, label: string) => void
  disabled: boolean
}

export default function ReplyCard({ reply, onOpen, onPick, disabled }: Props) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-3">
        {reply.title && <h3 className="text-sm font-semibold text-foreground">{reply.title}</h3>}
        <p className={reply.generated ? 'mt-1 text-sm text-foreground' : 'text-sm text-muted-foreground'}>{reply.text}</p>
        {reply.generated && <p className="mt-1 text-xs text-muted-foreground">Written by AI. Check it against the page.</p>}
        {reply.steps.length > 0 && (
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-foreground">
            {reply.steps.map(step => <li key={step}><Emphasised text={step} /></li>)}
          </ol>
        )}
        {reply.note && <p className="mt-2 text-xs text-muted-foreground">{reply.note}</p>}
        {reply.link && (
          <button type="button" onClick={() => onOpen(reply.link!.route)}
            className="mt-2 inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-emerald-700 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400">
            {reply.link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {reply.suggestions.length > 0 && reply.kind !== 'UNKNOWN' && <p className="text-xs text-muted-foreground">Not what you meant?</p>}
      <SuggestionChips suggestions={reply.suggestions} onPick={onPick} disabled={disabled} />
    </div>
  )
}
