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
      <div className="flex-1 overflow-y-auto min-h-0 rounded-xl border border-border bg-card p-4">
        <p className="text-sm whitespace-pre-wrap break-words">{text || 'This mail has no text.'}</p>
      </div>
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
        className="flex-1 min-h-0 w-full rounded-xl border border-border bg-white"
      />
    </div>
  )
}
