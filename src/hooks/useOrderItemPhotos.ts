import { useEffect, useMemo, useState } from 'react'
import { photoKey } from '@/components/orders/orderItem'
import { comboService } from '@/services/comboService'
import type { OrderItemResponse } from '@/services/orderService'
import { productService } from '@/services/productService'

const productPhoto = async (id: string) => (await productService.getProductById(id)).imageUrls?.[0]

/** A combo has no photo of its own, so it shows the first product in it. */
async function comboPhoto(id: string) {
  const first = (await comboService.getComboById(id)).items[0]
  return first && productPhoto(first.productId)
}

/** A photo for each order line, by `photoKey`. Order lines don't carry one. */
export function useOrderItemPhotos(items: OrderItemResponse[] | undefined) {
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const wanted = useMemo(() => [...new Set((items ?? []).filter(photoKey).map(i => `${i.productId ? 'product' : 'combo'}:${photoKey(i)}`))].sort().join(), [items])

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    Promise.all(wanted.split(',').map(async entry => {
      const [kind, id] = entry.split(':')
      return [id, await (kind === 'product' ? productPhoto : comboPhoto)(id).catch(() => undefined)] as const
    })).then(found => {
      if (!cancelled) setPhotos(Object.fromEntries(found.flatMap(([id, url]) => url ? [[id, url]] : [])))
    })
    return () => { cancelled = true }
  }, [wanted])

  return photos
}
