import { useState } from 'react'
import { Button } from '@/components/ui/button'

/**
 * A mail's body as its sender laid it out. The HTML is untrusted, so it runs in a frame with no scripts and no
 * access to this app. Pictures hosted elsewhere stay off until asked for, as they tell the sender the mail was opened.
 */
export function MailBody({ html, text }: { html: string | null; text: string | null }) {
  const [showImages, setShowImages] = useState(false)

  if (!html) {
    return (
      <PlainText text={text || 'This mail has no text.'} />
    )
  }

  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src data:${showImages ? ' https:' : ''}`
  const document = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><base target="_blank">${html}`

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2">
      {!showImages && /<img[^>]+src=["']?https?:/i.test(html) && (
        <div className="shrink-0 flex items-center gap-3 text-xs text-muted-foreground">
          Pictures from the internet are hidden.
          <Button variant="outline" size="sm" className="h-7" onClick={() => setShowImages(true)}>Show pictures</Button>
        </div>
      )}
      <iframe
        title="Mail"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        srcDoc={document}
        className="min-h-[360px] flex-1 w-full bg-white"
      />
    </div>
  )
}

/** Plain text, with the earlier mail it quotes folded away behind a button, as mail apps do. */
function PlainText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const lines = text.split('\n')
  const at = lines.findIndex(line => /^>/.test(line) || /^On .+ wrote:\s*$/i.test(line))
  const folded = at > 0 && lines.slice(at).some(line => /^>/.test(line))
  const shown = folded ? lines.slice(0, at).join('\n').trimEnd() : text

  return (
    <div className="flex-1 min-h-0 max-w-[680px] text-sm leading-relaxed">
      <p className="whitespace-pre-wrap break-words">{shown}</p>
      {folded && (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? 'Hide earlier mail' : 'Show earlier mail'}
            onClick={() => setOpen(!open)}
            className="mt-3 rounded-md bg-muted px-2 text-xs leading-5 tracking-widest text-muted-foreground hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            •••
          </button>
          {open && <p className="mt-2 border-l-2 border-border pl-3 text-xs text-muted-foreground whitespace-pre-wrap break-words">{lines.slice(at).join('\n')}</p>}
        </>
      )}
    </div>
  )
}
