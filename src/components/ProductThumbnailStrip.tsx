import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { cn } from '@/lib/utils'

type ProductThumbnailStripProps = {
  images: string[]
  selectedIndex: number
  onSelect: (index: number) => void
  productName: string
}

export function ProductThumbnailStrip({ images, selectedIndex, onSelect, productName }: ProductThumbnailStripProps) {
  if (images.length <= 1) return null

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 shrink-0">
      {images.map((url, index) => (
        <button
          key={index}
          onClick={() => onSelect(index)}
          className={cn(
            'size-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all',
            index === selectedIndex
              ? 'border-primary ring-1 ring-primary/20'
              : 'border-border/60 hover:border-muted-foreground/50'
          )}
        >
          <ImageWithFallback
            src={url}
            alt={`${productName} ${index + 1}`}
            className="w-full h-full object-cover"
            fallbackClassName="w-5 h-5 text-muted-foreground/40"
          />
        </button>
      ))}
    </div>
  )
}
