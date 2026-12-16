import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Paperclip, PenLine, RefreshCw, Reply } from 'lucide-react'
import { MailIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { ComposeMail } from '@/components/messaging/ComposeMail'
import { InlineReply } from '@/components/messaging/InlineReply'
import { MailBody } from '@/components/messaging/MailBody'
import { mailSendLabel } from '@/components/messaging/mailLabels'
import { messageService } from '@/services/messageService'
import { formatDateTime } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { InboxMail, InboxResponse, InboxSummary, Mailbox } from '@/types/messaging'

const PER_PAGE = 20

const errorText = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('')

const sender = (m: { fromName: string | null; fromEmail: string | null }) => m.fromName || m.fromEmail || 'Unknown sender'

/** The Sent and System lists show who a mail went to; the Inbox shows who it came from. */
const party = (m: { fromName: string | null; fromEmail: string | null; toEmails: string | null }, outgoing: boolean) =>
  outgoing ? m.toEmails || 'No recipient' : sender(m)

const dayGroup = (receivedAt: string | null) => {
  if (!receivedAt) return 'Earlier'
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const at = new Date(receivedAt).getTime()
  if (at >= start.getTime()) return 'Today'
  start.setDate(start.getDate() - 1)
  return at >= start.getTime() ? 'Yesterday' : 'Earlier'
}

const shortTime = (receivedAt: string | null) =>
  receivedAt
    ? new Intl.DateTimeFormat('en-US', dayGroup(receivedAt) === 'Earlier'
        ? { day: 'numeric', month: 'short' }
        : { hour: 'numeric', minute: '2-digit' }).format(new Date(receivedAt))
    : ''

const boxName: Record<Mailbox, string> = { inbox: 'Inbox', sent: 'Sent mail', system: 'System mail' }

const emptyText = (box: Mailbox, unreadOnly: boolean) =>
  unreadOnly ? 'Nothing unread'
    : box === 'system' ? 'No automatic mail in the last 30 days'
    : box === 'sent' ? 'Nothing sent from info@ebee.lk yet'
    : 'No mail for info@ebee.lk yet'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

const iconButton = 'grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-40 disabled:hover:bg-transparent'

/**
 * Mail for info@ebee.lk, read live from the mailbox each time. Laid out like a mail app: one line per mail, and an
 * open mail fills the page. The open mail is kept in the address (?mail=), so Back and a refresh both work.
 */
export default function Inbox({ unreadOnly = false, box = 'inbox' }: { unreadOnly?: boolean; box?: Mailbox }) {
  const outgoing = box !== 'inbox'
  const [params, setParams] = useSearchParams()
  const openUid = params.get('mail') ? Number(params.get('mail')) : null
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  // Each result remembers what it was asked for, so anything older counts as still loading.
  const [list, setList] = useState<{ key: string; data?: InboxResponse; error?: string }>({ key: '' })
  const [previews, setPreviews] = useState<{ key: string; byUid: Record<string, string> }>({ key: '', byUid: {} })
  const [mail, setMail] = useState<{ uid: number; data?: InboxMail; error?: string } | null>(null)
  const [composing, setComposing] = useState(false)
  const [replying, setReplying] = useState(false)
  const rowsRef = useRef<HTMLUListElement>(null)
  const listKey = `${page}:${refresh}`

  useEffect(() => {
    let cancelled = false
    messageService.getInbox(page, PER_PAGE, unreadOnly, box)
      .then(data => {
        if (cancelled) return
        setList({ key: listKey, data })
        const uids = data.content.map(m => m.uid)
        if (uids.length === 0) return
        // Previews are slower than the list, so they fill in after it has shown. A failure just leaves them out.
        messageService.getInboxPreviews(uids, box)
          .then(byUid => { if (!cancelled) setPreviews({ key: listKey, byUid }) })
          .catch(() => undefined)
      })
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
  const totalPages = list.data?.totalPages ?? 0
  const current = mail?.uid === openUid ? mail : null
  const at = rows.findIndex(m => m.uid === openUid)
  const previewFor = (uid: number) => (previews.key === listKey ? previews.byUid[String(uid)] : undefined)

  const groups: { name: string; mails: InboxSummary[] }[] = []
  for (const m of rows) {
    const name = dayGroup(m.receivedAt)
    if (groups.at(-1)?.name !== name) groups.push({ name, mails: [] })
    groups.at(-1)!.mails.push(m)
  }

  const openMail = (uid: number) => { setReplying(false); setParams({ mail: String(uid) }) }
  const backToList = () => {
    const uid = openUid
    setReplying(false)
    setParams({})
    // Put focus back on the mail just read, so the keyboard picks up where it left off.
    if (uid !== null) requestAnimationFrame(() => rowsRef.current?.querySelector<HTMLButtonElement>(`button[data-uid="${uid}"]`)?.focus())
  }
  const step = (by: number) => { const next = rows[at + by]; if (next) openMail(next.uid) }
  const startReply = () => { if (!outgoing && current?.data?.fromEmail) setReplying(true) }

  // Mail-app keys: j and k move, o opens, u goes back, r replies, c writes.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || composing) return
      const buttons = [...(rowsRef.current?.querySelectorAll<HTMLButtonElement>('button[data-uid]') ?? [])]
      const focused = buttons.indexOf(document.activeElement as HTMLButtonElement)
      if (event.key === 'c') { event.preventDefault(); setComposing(true); return }
      if (openUid === null) {
        if (event.key === 'j' || event.key === 'ArrowDown') { event.preventDefault(); buttons[Math.min(buttons.length - 1, focused + 1)]?.focus() }
        else if (event.key === 'k' || event.key === 'ArrowUp') { event.preventDefault(); buttons[Math.max(0, focused - 1)]?.focus() }
        else if ((event.key === 'o' || event.key === 'Enter') && focused >= 0) { event.preventDefault(); openMail(Number(buttons[focused].dataset.uid)) }
      } else if (event.key === 'u' || event.key === 'Escape') { backToList() }
      else if (event.key === 'r') { event.preventDefault(); startReply() }
      else if (event.key === 'j') { step(1) }
      else if (event.key === 'k') { step(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const first = page * PER_PAGE + 1
  const range = total === 0 ? '0 mails' : `${first}–${first + rows.length - 1} of ${total.toLocaleString('en-US')}`

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="shrink-0 flex h-14 items-center gap-1 border-b border-border px-3">
        {openUid === null ? (
          <>
            <Button className="mr-2 h-10 gap-2 rounded-full px-5" onClick={() => setComposing(true)}>
              <PenLine className="size-4" /> New mail
            </Button>
            <button type="button" className={iconButton} aria-label="Check again" title="Check again" onClick={() => setRefresh(n => n + 1)}>
              <RefreshCw className="size-4" />
            </button>
            <span className="flex-1" />
            <span className="px-2 text-xs text-muted-foreground tabular-nums" role="status">{loading ? 'Loading mail' : range}</span>
            <button type="button" className={iconButton} aria-label="Newer mail" title="Newer" disabled={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" className={iconButton} aria-label="Older mail" title="Older" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
              <ChevronRight className="size-4" />
            </button>
          </>
        ) : (
          <>
            <button type="button" className={iconButton} aria-label="Back to the list" title="Back to the list (u)" onClick={backToList}>
              <ArrowLeft className="size-4" />
            </button>
            <button type="button" className={iconButton} aria-label="Check again" title="Check again" onClick={() => setRefresh(n => n + 1)}>
              <RefreshCw className="size-4" />
            </button>
            <span className="flex-1" />
            {at >= 0 && <span className="px-2 text-xs text-muted-foreground tabular-nums">{at + 1} of {rows.length} on this page</span>}
            <button type="button" className={iconButton} aria-label="Newer mail" title="Newer (k)" disabled={at <= 0} onClick={() => step(-1)}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" className={iconButton} aria-label="Older mail" title="Older (j)" disabled={at < 0 || at >= rows.length - 1} onClick={() => step(1)}>
              <ChevronRight className="size-4" />
            </button>
          </>
        )}
      </div>

      {openUid === null ? (
        <section aria-label={unreadOnly ? 'Unread mail' : boxName[box]} className="flex-1 min-h-0 overflow-y-auto">
          {loading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState icon={MailIcon} title={list.error ?? emptyText(box, unreadOnly)} size="sm" />
          ) : (
            <ul ref={rowsRef}>
              {groups.map(group => (
                <li key={group.name}>
                  <h2 className="border-b border-border px-5 py-2 text-xs font-medium text-muted-foreground">{group.name}</h2>
                  <ul>
                    {group.mails.map(m => (
                      <li key={m.uid}>
                        <button
                          type="button"
                          data-uid={m.uid}
                          onClick={() => openMail(m.uid)}
                          className={cn(
                            'grid h-10 w-full grid-cols-[200px_1fr_72px] items-center gap-4 border-b border-border px-5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 hover:relative hover:shadow-md',
                            !outgoing && !m.read ? 'bg-card font-semibold' : 'bg-muted',
                          )}
                        >
                          <span className="truncate">
                            {!outgoing && !m.read && <span className="sr-only">Unread. </span>}
                            {outgoing && <span className="sr-only">To </span>}
                            {party(m, outgoing)}
                          </span>
                          <span className="truncate text-muted-foreground">
                            <span className={cn('text-foreground', !(!outgoing && !m.read) && 'font-normal')}>{m.subject || '(no subject)'}</span>
                            {previewFor(m.uid) ? ` – ${previewFor(m.uid)}` : ''}
                          </span>
                          <span className="text-right text-xs tabular-nums">{shortTime(m.receivedAt)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-label="Open mail" aria-busy={!current} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 py-5 lg:pl-20">
          {!current ? (
            <div className="space-y-3">
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-10 w-1/2" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : !current.data ? (
            <div className="m-auto text-sm text-muted-foreground" role="alert">{current.error}</div>
          ) : (
            <MailView
              mail={current.data}
              boxLabel={boxName[box]}
              outgoing={outgoing}
              replying={replying}
              onReply={startReply}
              onCloseReply={() => setReplying(false)}
              onSent={() => setRefresh(n => n + 1)}
            />
          )}
        </section>
      )}

      {composing && <ComposeMail onClose={() => setComposing(false)} onSent={() => setRefresh(n => n + 1)} />}
    </div>
  )
}

function MailView({ mail, boxLabel, outgoing, replying, onReply, onCloseReply, onSent }: {
  mail: InboxMail
  boxLabel: string
  outgoing: boolean
  replying: boolean
  onReply: () => void
  onCloseReply: () => void
  onSent: () => void
}) {
  const when = mail.receivedAt ? formatDateTime(mail.receivedAt) : 'earlier'
  const name = outgoing ? mail.toEmails ?? '' : sender(mail)

  return (
    <div className="flex min-h-0 max-w-[820px] flex-1 flex-col gap-4">
      <h2 className="flex shrink-0 items-center gap-3 text-xl font-semibold break-words">
        {mail.subject || '(no subject)'}
        <span className="rounded bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">{boxLabel}</span>
      </h2>
      <div className="shrink-0 flex items-start gap-4">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-muted text-sm font-semibold">
          {initials(name)}
        </span>
        <p className="min-w-0 flex-1 text-sm break-words">
          <span className="font-semibold">{outgoing ? `To ${name}` : sender(mail)}</span>
          {!outgoing && mail.fromName && <span className="ml-1.5 text-xs text-muted-foreground">&lt;{mail.fromEmail}&gt;</span>}
          <span className="block text-xs text-muted-foreground">
            {outgoing ? `from ${mail.fromEmail}` : `to ${mailSendLabel}`}
          </span>
        </p>
        <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{when}</span>
      </div>
      {mail.attachments.length > 0 && (
        <ul aria-label="Attachments, open them in your mail app" className="shrink-0 flex flex-wrap gap-2">
          {mail.attachments.map((a, i) => (
            <li key={i} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs">
              <Paperclip className="size-3.5" aria-hidden="true" /> {a.name}
            </li>
          ))}
        </ul>
      )}
      <MailBody key={mail.uid} html={mail.html} text={mail.text} />
      {!outgoing && mail.fromEmail && (
        <div className="shrink-0 pb-4">
          {replying ? (
            <InlineReply mail={mail} when={when} onClose={onCloseReply} onSent={onSent} />
          ) : (
            <Button variant="outline" className="h-9 gap-2 rounded-full px-5" onClick={onReply}>
              <Reply className="size-4" /> Reply
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
