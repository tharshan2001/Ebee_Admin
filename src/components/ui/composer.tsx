"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import { CheckIcon, ChevronDownIcon, CopyIcon, SendIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type ComposerRecipient = {
  name: string
  detail?: string
  avatar?: string
}

export type ComposerDraft = {
  id: string
  label: string
  subject?: string
  body: string
}

export type ComposerSend = {
  id: string
  label: string
  icon?: React.ReactNode
  /** Shows a busy label and blocks the button while a send is in flight. */
  pending?: boolean
  /** Called with the (possibly edited) message when the user picks this target. */
  onSend: (message: { to: string; subject: string; body: string; draft: ComposerDraft }) => void
}

type ComposerProps = Omit<React.ComponentProps<"div">, "onChange"> & {
  drafts: ComposerDraft[]
  to?: ComposerRecipient | string
  sends?: ComposerSend[]
  editable?: boolean
  defaultDraftId?: string
  /** Turns the recipient chip into a typed address field (several allowed, comma separated). */
  toEditable?: boolean
  toPlaceholder?: string
  bodyPlaceholder?: string
  autoFocusBody?: boolean
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function Composer({
  drafts,
  to,
  sends,
  editable = true,
  defaultDraftId,
  toEditable = false,
  toPlaceholder,
  bodyPlaceholder,
  autoFocusBody,
  className,
  ...props
}: ComposerProps) {
  const layoutId = React.useId()
  const [activeId, setActiveId] = React.useState(
    defaultDraftId ?? drafts[0]?.id ?? ""
  )
  // Edits are kept per draft so switching tabs never loses typing.
  const [edits, setEdits] = React.useState<
    Record<string, { subject?: string; body?: string }>
  >({})
  const [copied, setCopied] = React.useState(false)
  const [toText, setToText] = React.useState(() =>
    typeof to === "string" ? to : (to?.detail ?? "")
  )

  const active = drafts.find((d) => d.id === activeId) ?? drafts[0]
  if (!active) return null

  const subject = edits[active.id]?.subject ?? active.subject ?? ""
  const body = edits[active.id]?.body ?? active.body

  const recipient: ComposerRecipient | undefined =
    typeof to === "string" ? { name: to } : to
  const address = toEditable ? toText : (recipient?.detail ?? "")

  const targets: ComposerSend[] = sends?.length
    ? sends
    : [
        {
          id: "mail",
          label: "Open in Mail",
          icon: <SendIcon />,
          onSend: ({ to: address, subject, body }) => {
            window.location.href = `mailto:${address}?subject=${encodeURIComponent(
              subject
            )}&body=${encodeURIComponent(body)}`
          },
        },
      ]
  const [primary, ...others] = targets

  function setField(field: "subject" | "body", value: string) {
    setEdits((prev) => ({
      ...prev,
      [active.id]: { ...prev[active.id], [field]: value },
    }))
  }

  async function copy() {
    await navigator.clipboard.writeText(subject ? `${subject}\n\n${body}` : body)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const ready =
    (!toEditable || toText.trim() !== "") && subject.trim() !== "" && body.trim() !== ""

  function send(target: ComposerSend) {
    target.onSend({ to: address, subject, body, draft: active })
  }

  return (
    <div
      data-slot="composer"
      className={cn(
        "w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card text-card-foreground",
        className
      )}
      {...props}
    >
      {/* Version tabs, only worth showing when there is a choice */}
      {drafts.length > 1 && <div
        data-slot="composer-versions"
        role="tablist"
        aria-label="Message versions"
        className="flex flex-wrap gap-1 p-2"
      >
        {drafts.map((draft, i) => {
          const selected = draft.id === active.id
          return (
            <button
              key={draft.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(draft.id)}
              className={cn(
                "relative flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {selected && (
                <motion.span
                  layoutId={`${layoutId}-pill`}
                  className="absolute inset-0 rounded-xl bg-muted"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <span
                className={cn(
                  "relative grid size-5 place-items-center rounded-md text-xs font-medium",
                  selected ? "bg-border text-foreground" : "bg-muted"
                )}
              >
                {LETTERS[i] ?? i + 1}
              </span>
              <span className="relative">{draft.label}</span>
            </button>
          )
        })}
      </div>}

      {toEditable && (
        <div
          data-slot="composer-to"
          className="flex items-center gap-3 border-t border-border px-4 py-2.5 text-sm first:border-t-0"
        >
          <label htmlFor={`${layoutId}-to`} className="text-muted-foreground">
            To:
          </label>
          <input
            id={`${layoutId}-to`}
            type="text"
            inputMode="email"
            autoComplete="off"
            value={toText}
            readOnly={!editable}
            placeholder={toPlaceholder}
            onChange={(e) => setToText(e.target.value)}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </div>
      )}

      {!toEditable && recipient && (
        <div
          data-slot="composer-to"
          className="flex items-center gap-3 border-t border-border px-4 py-2.5 text-sm first:border-t-0"
        >
          <span className="text-muted-foreground">To:</span>
          <span className="flex items-center gap-2 rounded-full bg-muted py-1 pr-3 pl-1">
            <Avatar size="sm">
              {recipient.avatar && <AvatarImage src={recipient.avatar} alt="" />}
              <AvatarFallback className="text-xs">
                {initials(recipient.name)}
              </AvatarFallback>
            </Avatar>
            <span className="font-medium">{recipient.name}</span>
          </span>
          {recipient.detail && (
            <span className="truncate text-muted-foreground">{recipient.detail}</span>
          )}
        </div>
      )}

      {(active.subject !== undefined || subject) && (
        <div
          data-slot="composer-subject"
          className="flex items-center gap-3 border-t border-border px-4 py-2.5 text-sm first:border-t-0"
        >
          <label htmlFor={`${layoutId}-subject`} className="text-muted-foreground">
            Subject:
          </label>
          <input
            id={`${layoutId}-subject`}
            value={subject}
            readOnly={!editable}
            maxLength={200}
            onChange={(e) => setField("subject", e.target.value)}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </div>
      )}

      {/* Body cross-fades when the version changes */}
      <div data-slot="composer-body" className="border-t border-border px-4 pt-3 pb-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
            <textarea
              value={body}
              readOnly={!editable}
              onChange={(e) => setField("body", e.target.value)}
              rows={Math.max(6, body.split("\n").length + 1)}
              aria-label="Message body"
              placeholder={bodyPlaceholder}
              autoFocus={autoFocusBody}
              className="w-full resize-none bg-transparent text-sm leading-6 outline-none"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        data-slot="composer-actions"
        className="flex items-center justify-end gap-2 px-3 pb-3"
      >
        <Button type="button" variant="outline" size="sm" data-sound="copy" onClick={copy}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </Button>

        {primary && (
          <div className="flex items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(others.length > 0 && "rounded-r-none border-r-0")}
              disabled={!ready || primary.pending}
              onClick={() => send(primary)}
            >
              {primary.icon ?? <SendIcon />}
              {primary.label}
            </Button>
            {others.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="More ways to send"
                  className="inline-flex h-8 items-center rounded-r-full border border-border bg-background px-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronDownIcon className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {others.map((target) => (
                    <DropdownMenuItem key={target.id} onClick={() => send(target)}>
                      {target.icon}
                      {target.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export { Composer }
