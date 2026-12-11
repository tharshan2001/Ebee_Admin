import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'

/** The photo and signature taken at the door, shown on the order and enlarged on click. */
export function DeliveryProof({ photoUrl, signatureUrl, delivered }: {
  photoUrl: string | null
  signatureUrl: string | null
  delivered: boolean
}) {
  const [open, setOpen] = useState<{ label: string; url: string } | null>(null)
  // Nothing to say before delivery; after it, a missing proof is worth saying.
  if (!photoUrl && !signatureUrl && !delivered) return null

  const proofs = [
    { label: 'Photo', url: photoUrl },
    { label: 'Signature', url: signatureUrl },
  ]

  return (
    <div className="mt-5 border-t border-border pt-4 print:hidden">
      <h2 className="type-card-title mb-2 text-foreground">Proof of delivery</h2>
      {!photoUrl && !signatureUrl ? (
        <p className="text-muted-foreground">No photo or signature was recorded for this delivery.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {proofs.map(({ label, url }) => (
            <figure key={label} className="space-y-1">
              {url ? (
                <button type="button" onClick={() => setOpen({ label, url })} aria-label={`Enlarge delivery ${label.toLowerCase()}`}
                  className="block h-44 w-full overflow-hidden rounded-lg border border-border bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <ImageWithFallback src={url} alt={`Delivery ${label.toLowerCase()}`} className="h-full w-full object-contain" />
                </button>
              ) : (
                <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground">
                  No {label.toLowerCase()}
                </div>
              )}
              <figcaption className="text-xs text-muted-foreground">{label}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Delivery {open?.label.toLowerCase()}</DialogTitle>
          </DialogHeader>
          {open && (
            <>
              <img src={open.url} alt={`Delivery ${open.label.toLowerCase()}`} className="max-h-[70vh] w-full rounded-lg bg-white object-contain" />
              <a href={open.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-emerald-700 hover:underline">Open original</a>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
