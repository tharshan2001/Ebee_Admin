import { MapPin } from 'lucide-react'
import { Map as MapView, MapControls, MapMarker, MarkerContent } from '@/components/ui/map'

const STYLE = 'https://tiles.openfreemap.org/styles/bright'

export default function LocationMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  return (
    <div className="h-44 w-full overflow-hidden rounded-lg border border-border">
      {/* Keyed, so that another customer's map starts at their point. Scrolling the page does not zoom it. */}
      <MapView key={`${latitude},${longitude}`} center={[longitude, latitude]} zoom={15} scrollZoom={false} showAttribution={false}
        styles={{ light: STYLE, dark: STYLE }} className="h-full w-full">
        <MapControls position="top-right" showZoom />
        <MapMarker longitude={longitude} latitude={latitude} anchor="bottom">
          <MarkerContent>
            <MapPin className="size-8 fill-destructive text-white drop-shadow" aria-label="Saved location" />
          </MarkerContent>
        </MapMarker>
      </MapView>
    </div>
  )
}
