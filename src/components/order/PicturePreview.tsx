import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export interface Picture { src: string; title: string }

/** A product's picture or a payment slip, large. */
export default function PicturePreview({ picture, onClose }: { picture: Picture | null; onClose: () => void }) {
  return (
    <Dialog open={!!picture} onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle className="pr-8">{picture?.title}</DialogTitle></DialogHeader>
        {picture && <img src={picture.src} alt={picture.title} className="max-h-[65vh] w-full object-contain" />}
      </DialogContent>
    </Dialog>
  )
}
