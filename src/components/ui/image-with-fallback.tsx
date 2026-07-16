import { useState } from 'react'
import { Package } from 'lucide-react'

export function ImageWithFallback({ src, alt, className, fallbackClassName }: {
  src?: string | null
  alt?: string
  className?: string
  fallbackClassName?: string
}) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <Package className={fallbackClassName ?? 'w-3.5 h-3.5 text-muted-foreground/40'} />
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />
}
