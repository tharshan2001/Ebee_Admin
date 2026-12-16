import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Mail, PenLine, Paperclip, RefreshCw, Reply } from 'lucide-react'
import { ChevronLeftIcon, ChevronRightIcon, MailIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { ComposeMail, type MailDraft } from '@/components/messaging/ComposeMail'
import { MailBody } from '@/components/messaging/MailBody'
import { messageService } from '@/services/messageService'
import { formatDateTime } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { InboxMail, InboxResponse, InboxSummary, Mailbox } from '@/types/messaging'

const PER_PAGE = 20

const errorText = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('')

const sender = (m: { fromName: string | null; fromEmail: string | null }) => m.fromName || m.fromEmail || 'Unknown sender'

/** The Outbox lists who a mail went to; the Inbox lists who it came from. */
const party = (m: { fromName: string | null; fromEmail: string | null; toEmails: string | null }, sent: boolean) =>
  sent ? m.toEmails || 'No recipient' : sender(m)

const quote = (mail: InboxMail) => {
  const when = mail.receivedAt ? formatDateTime(mail.receivedAt) : 'earlier'
  const lines = (mail.text ?? '').trim().split('\n').map(line => `> ${line}`).join('\n')
  return `\n\nOn ${when}, ${sender(mail)} wrote:\n${lines}`
}

const dayGroup = (receivedAt: string | null) => {
  if (!receivedAt) return 'Earlier'
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const at = new Date(receivedAt).getTime()
  if (at >= start.getTime()) return 'Today'
  start.setDate(start.getDate() - 1)
  return at >= start.getTime() ? 'Yesterday' : 'Earlier'
}

/** Mail sent to info@ebee.lk, read live from the mailbox each time: the list on the left, the open mail beside it. */
export default function Inbox({ unreadOnly = false, box = 'inbox' }: { unreadOnly?: boolean; box?: Mailbox }) {
  const system = box === 'system'
  const sent = box !== 'inbox'
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [openUid, setOpenUid] = useState<number | null>(null)
  // Each result remembers what it was asked for, so anything older counts as still loading.
  const [list, setList] = useState<{ key: string; data?: InboxResponse; error?: string }>({ key: '' })
  const [mail, setMail] = useState<{ uid: number; data?: InboxMail; error?: string } | null>(null)
  const [draft, setDraft] = useState<MailDraft | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listKey = `${page}:${refresh}`

  useEffect(() => {
    let cancelled = false
    messageService.getInbox(page, PER_PAGE, unreadOnly, box)
      .then(data => { if (!cancelled) setList({ key: listKey, data }) })
      .catch(err => { if (!cancelled) setList({ key: listKey, error: errorText(err, "Couldn't load the inbox") }) })
    return () => { cancelled = true }
  }, [page, listKey, unreadOnly, box])

  useEffect(() => {
    if (openUid === null) return
    let cancelled = false
    messageService.getInboxMail(openUid, box)
      .then(data => { if (!cancelled) setMail({ uid: openUid, data }) })
      .catch(err => { if (!cancelled) setMail({ uid: openUid, error: errorText(err, "Couldn't open the mail") }) })
    return () => { cancelled = true }
  }, [openUid, box])

  const loading = list.key !== listKey
  const rows = loading ? [] : list.data?.content ?? []
  const total = list.data?.totalElements ?? 0
  const current = mail?.uid === openUid ? mail : null

  const groups: { name: string; mails: InboxSummary[] }[] = []
  for (const m of rows) {
    const name = dayGroup(m.receivedAt)
    if (groups.at(-1)?.name !== name) groups.push({ name, mails: [] })
    groups.at(-1)!.mails.push(m)
  }

  /** Arrow keys move between mails, Enter opens one, Escape comes back to the open one. */
  const onKeyDown = (event: KeyboardEvent) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-uid]') ?? [])]
    if (event.key === 'Escape') {
      items.find(b => b.dataset.uid === String(openUid))?.focus()
      return
    }
    const at = items.indexOf(event.target as HTMLButtonElement)
    if (at < 0 || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    items[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
  }

  return (
    <div className="flex h-full overflow-hidden rounded-xl border border-border bg-card" onKeyDown={onKeyDown}>
      <section aria-label={system ? 'System mail' : sent ? 'Sent mail' : unreadOnly ? 'Unread mail' : 'All mail'} className="flex w-[360px] shrink-0 flex-col border-r border-border">
        <div className="shrink-0 flex items-center justify-between border-b border-border px-4 py-2">
          <p className="text-sm font-semibold" role="status">
            {loading ? 'Loading mail' : `${total} ${unreadOnly ? 'unread' : system ? 'system' : sent ? 'sent' : total === 1 ? 'mail' : 'mails'}`}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setRefresh(n => n + 1)}>
              <RefreshCw className="size-3.5" /> Check again
            </Button>
            <Button size="sm" className="h-8 gap-1.5" onClick={() => setDraft({ to: '', subject: '', body: '' })}>
              <PenLine className="size-3.5" /> New mail
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4 text-center">
            <EmptyState
              icon={MailIcon}
              title={list.error ?? (unreadOnly ? 'Nothing unread' : system ? 'No automatic mail in the last 30 days' : sent ? 'Nothing sent from info@ebee.lk yet' : 'No mail for info@ebee.lk yet')}
              size="sm"
            />
          </div>
        ) : (
          <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto">
            {groups.map(group => (
              <li key={group.name}>
                <h2 className="px-4 pt-3 pb-1 text-xs font-semibold text-muted-foreground">{group.name}</h2>
                <ul>
                  {group.mails.map(m => (
                    <li key={m.uid}>
                      <button
                        type="button"
                        data-uid={m.uid}
                        aria-current={m.uid === openUid ? 'true' : undefined}
                        onClick={() => setOpenUid(m.uid)}
                        className={cn(
                          'grid w-full grid-cols-[8px_36px_1fr_auto] items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700',
                          m.uid === openUid ? 'bg-brand-green/10' : 'hover:bg-muted',
                        )}
                      >
                        <span aria-hidden="true" className={cn('size-2 rounded-full', !sent && !m.read && 'bg-emerald-700')} />
                        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-border bg-muted text-xs font-semibold">
                          {initials(party(m, sent))}
                        </span>
                        <span className={cn('min-w-0', !sent && !m.read && 'font-semibold')}>
                          {!sent && !m.read && <span className="sr-only">Unread. </span>}
                          {sent && <span className="sr-only">To </span>}
                          <span className="block truncate text-sm">{party(m, sent)}</span>
                          <span className="block truncate text-sm">{m.subject || '(no subject)'}</span>
                        </span>
                        <span className="self-start text-xs text-muted-foreground tabular-nums">
                          {m.receivedAt && new Intl.DateTimeFormat('en-US', dayGroup(m.receivedAt) === 'Earlier'
                            ? { day: 'numeric', month: 'short' }
                            : { hour: 'numeric', minute: '2-digit' }).format(new Date(m.receivedAt))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}

        {(list.data?.totalPages ?? 0) > 1 && (
          <div className="mt-auto shrink-0 flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
            <Button variant="outline" size="sm" className="h-8" onClick={() => setPage(page - 1)} disabled={page === 0}>
              <ChevronLeftIcon className="size-4" /> Newer
            </Button>
            <span>Page {page + 1} of {list.data?.totalPages}</span>
            <Button variant="outline" size="sm" className="h-8" onClick={() => setPage(page + 1)} disabled={page >= (list.data?.totalPages ?? 1) - 1}>
              Older <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        )}
      </section>

      <section aria-label="Open mail" className="flex min-w-0 flex-1 flex-col gap-3 p-6" aria-busy={openUid !== null && !current}>
        {openUid === null ? (
          <div className="m-auto text-center text-sm text-muted-foreground">
            <Mail className="mx-auto mb-2 size-8" aria-hidden="true" />
            Choose a mail to read it here.
          </div>
        ) : !current ? (
          <div className="space-y-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : !current.data ? (
          <div className="m-auto text-sm text-muted-foreground" role="alert">{current.error}</div>
        ) : (
          <>
            <h2 className="shrink-0 text-xl font-semibold break-words">{current.data.subject || '(no subject)'}</h2>
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm min-w-0 break-words">
                <span className="font-semibold">{sent ? `To ${current.data.toEmails ?? ''}` : sender(current.data)}</span>
                <span className="block text-xs text-muted-foreground">
                  {sent ? `From ${current.data.fromEmail}` : current.data.fromEmail}
                  {current.data.receivedAt && ` · ${formatDateTime(current.data.receivedAt)}`}
                </span>
              </p>
              {!sent && current.data.fromEmail && (
                <Button
                  size="sm"
                  className="h-8 gap-1.5"
                  onClick={() => {
                    const mail = current.data!
                    setDraft({
                      to: mail.fromEmail ?? '',
                      subject: /^re:/i.test(mail.subject ?? '') ? mail.subject ?? '' : `Re: ${mail.subject ?? ''}`,
                      body: quote(mail),
                      replyToUid: mail.uid,
                    })
                  }}
                >
                  <Reply className="size-3.5" /> Reply
                </Button>
              )}
            </div>
            {current.data.attachments.length > 0 && (
              <ul aria-label="Attachments, open them in your mail app" className="shrink-0 flex flex-wrap gap-2">
                {current.data.attachments.map((a, i) => (
                  <li key={i} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs">
                    <Paperclip className="size-3.5" aria-hidden="true" /> {a.name}
                  </li>
                ))}
              </ul>
            )}
            <MailBody key={current.data.uid} html={current.data.html} text={current.data.text} />
          </>
        )}
      </section>

      {draft && <ComposeMail draft={draft} onClose={() => setDraft(null)} onSent={() => setRefresh(n => n + 1)} />}
    </div>
  )
}
