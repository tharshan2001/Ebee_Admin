import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ActionPreview, AssistantReply, Choice } from '@/services/assistantService'
import ActionCard from './ActionCard'
import DetailsCard from './DetailsCard'
import FormCard from './forms/FormCard'
import type { Found, FormState } from './forms/types'

/** Guide steps mark button and field names as **bold**; nothing else is interpreted. */
function Emphasised({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part))
}

interface Props {
  reply: AssistantReply
  onOpen: (route: string) => void
  onAction: (action: ActionPreview) => void
  /** Absent when the choices can no longer be picked. */
  onChoose?: (choice: Choice) => void
  form?: FormState
  /** Records made earlier in this chat, by the form that made them. */
  made?: { form: string; record: Found }[]
  onForm: (form: FormState) => void
}

export default function ReplyMessage({ reply, onOpen, onAction, onChoose, form, made, onForm }: Props) {
  const linkStyle = 'inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-emerald-700 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-400'
  return (
    <div className="space-y-2">
      <div className="mr-auto w-fit max-w-[92%] space-y-2 rounded-xl bg-muted px-3 py-2 text-sm text-foreground">
        <p className="whitespace-pre-line break-words">{reply.text}</p>
        {reply.steps.length > 0 && (
          <ol className="list-decimal space-y-1.5 pl-5">
            {reply.steps.map(step => <li key={step}><Emphasised text={step} /></li>)}
          </ol>
        )}
        {reply.rows.length > 0 && (
          <ul className="divide-y divide-border">
            {reply.rows.map((row, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-1.5">
                <div className="min-w-0">
                  {row.route
                    ? <button type="button" onClick={() => onOpen(row.route!)} className="block max-w-full truncate rounded-sm text-left font-medium hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">{row.label}</button>
                    : <span className="block truncate font-medium">{row.label}</span>}
                  {row.detail && <span className="block truncate text-xs text-muted-foreground">{row.detail}</span>}
                </div>
                <span className="shrink-0 tabular-nums">{row.value}</span>
              </li>
            ))}
          </ul>
        )}
        {reply.note && <p className="text-xs text-muted-foreground">{reply.note}</p>}
        {reply.generated && reply.kind !== 'CHAT' && <p className="text-xs text-muted-foreground">Written by AI. Check it against the page.</p>}
        {reply.link && (
          <button type="button" onClick={() => onOpen(reply.link!.route)} className={linkStyle}>
            {reply.link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {!!reply.choices?.length && (
        <div role="group" aria-label="Choices" className="flex flex-col items-start gap-1.5">
          {reply.choices.map(choice => (
            <Button key={choice.id} type="button" variant="outline" size="sm" disabled={!onChoose}
              className="h-auto max-w-full whitespace-normal py-1.5 text-left" onClick={() => onChoose?.(choice)}>
              {choice.label}
            </Button>
          ))}
        </div>
      )}
      {reply.kind === 'FORM' && reply.form?.endsWith('-view') && <DetailsCard name={reply.form} query={reply.query ?? ''} state={form} onChange={onForm} onOpen={onOpen} />}
      {reply.kind === 'FORM' && reply.form && !reply.form.endsWith('-view') && <FormCard name={reply.form} title={reply.title} state={form} made={made} onChange={onForm} onOpen={onOpen} />}
      {reply.action && <ActionCard action={reply.action} onChange={onAction} onOpen={onOpen} />}
    </div>
  )
}
