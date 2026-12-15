import { lazy, Suspense, useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { customerService, type CustomerLocation as Location } from '@/services/customerService'
import { useAuthStore } from '@/stores/authStore'
import { formatDayTime } from '@/lib/deliveryStatus'

// The map library is only fetched for a customer who has a point.
const LocationMap = lazy(() => import('./LocationMap'))

/** Where this customer's deliveries go, when a point has been saved on their address. Admins only. */
export function CustomerLocation({ customerId }: { customerId: string }) {
  const role = useAuthStore(s => s.user?.role)
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const [loaded, setLoaded] = useState<{ customerId: string; location: Location } | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    customerService.getLocation(customerId)
      .then(location => { if (!cancelled) setLoaded({ customerId, location }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [customerId, isAdmin])

  const at = loaded?.customerId === customerId ? loaded.location : null
  if (!at || at.latitude == null || at.longitude == null) return null

  const details = [
    at.source && (at.source === 'CUSTOMER' ? 'Set by the customer' : 'Recorded by a driver'),
    at.accuracy != null && `within ${at.accuracy} m`,
    at.locatedAt && formatDayTime(at.locatedAt),
  ].filter(Boolean).join(', ')

  return (
    <div className="pt-2 mt-2 border-t border-border space-y-1.5">
      <p className="text-xs text-muted-foreground uppercase tracking-wider">Location</p>
      <Suspense fallback={<Skeleton className="h-44 w-full rounded-lg" />}>
        <LocationMap latitude={at.latitude} longitude={at.longitude} />
      </Suspense>
      {details && <p className="text-xs text-muted-foreground first-letter:uppercase">{details}</p>}
      <a className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        href={`https://www.google.com/maps?q=${at.latitude},${at.longitude}`} target="_blank" rel="noreferrer">
        <MapPin className="size-3.5" />Open in Google Maps
      </a>
    </div>
  )
}
