import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { orderService, type OrderLocation as Location } from '@/services/orderService'
import { useAuthStore } from '@/stores/authStore'
import { formatDayTime } from '@/lib/deliveryStatus'

const link = 'inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline'
const map = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`

/** Where an order goes and where it was handed over, when either is known. Staff only. */
export function OrderLocation({ orderId, delivered }: { orderId: string; delivered?: string | null }) {
  const role = useAuthStore(s => s.user?.role)
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const [loaded, setLoaded] = useState<{ orderId: string; location: Location } | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    orderService.getLocation(orderId)
      .then(location => { if (!cancelled) setLoaded({ orderId, location }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [orderId, isAdmin, delivered])

  const at = loaded?.orderId === orderId ? loaded.location : null
  if (!at || (at.latitude == null && at.deliveredLatitude == null)) return null

  const metres = (accuracy: number | null) => accuracy != null && `within ${accuracy} m`
  const from = at.source && (at.source === 'CUSTOMER' ? 'Set by the customer' : 'Recorded by a driver')

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h2 className="type-card-title mb-2 text-foreground">Location</h2>
      <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-3">
        {at.latitude != null && at.longitude != null && (
          <Spot label="Delivery spot" lat={at.latitude} lng={at.longitude}
            details={[from, metres(at.accuracy), at.locatedAt && formatDayTime(at.locatedAt)]} />
        )}
        {at.deliveredLatitude != null && at.deliveredLongitude != null && (
          <Spot label="Handed over" lat={at.deliveredLatitude} lng={at.deliveredLongitude}
            details={[metres(at.deliveredAccuracy), delivered && formatDayTime(delivered)]}
            warning={at.farFromPin ? 'More than 500 m from the delivery spot' : undefined} />
        )}
      </dl>
    </div>
  )
}

function Spot({ label, lat, lng, details, warning }: {
  label: string; lat: number; lng: number
  details: (string | false | null | undefined)[]; warning?: string
}) {
  const text = details.filter(Boolean).join(', ')
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        <a className={link} href={map(lat, lng)} target="_blank" rel="noreferrer">
          <MapPin className="size-4" />Open in Google Maps
        </a>
        {text && <div className="text-muted-foreground first-letter:uppercase">{text}</div>}
        {warning && <div className="text-destructive">{warning}</div>}
      </dd>
    </>
  )
}
