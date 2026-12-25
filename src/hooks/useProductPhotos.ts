import { useEffect, useMemo, useState } from 'react'
import { productService } from '@/services/productService'

/** The first picture of each product, by product id. Order lines don't carry one. */
export function useProductPhotos(productIds: string[]) {
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const wanted = useMemo(() => [...new Set(productIds)].sort().join(), [productIds])

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    Promise.allSettled(wanted.split(',').map(id => productService.getProductById(id))).then(answers => {
      if (cancelled) return
      setPhotos(Object.fromEntries(answers.flatMap(answer =>
        answer.status === 'fulfilled' && answer.value.imageUrls?.[0] ? [[answer.value.id, answer.value.imageUrls[0]]] : [])))
    })
    return () => { cancelled = true }
  }, [wanted])

  return photos
}
