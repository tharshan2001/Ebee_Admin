import { useState, type ReactNode } from 'react'
import { Loader2, Unplug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

/** A real request to our own server, because the browser's online flag can be wrong. */
async function canReachServer() {
  try {
    await fetch(`/?probe=${Date.now()}`, { method: 'HEAD', cache: 'no-store' })
    return true
  } catch {
    return false
  }
}

/**
 * With no network connection, covers the whole screen with an unplugged icon and a Retry button.
 * The app stays mounted underneath, so a form someone is filling in isn't lost, but it can't be reached.
 */
export function OfflineGate({ children }: { children: ReactNode }) {
  const online = useOnlineStatus()
  const [checking, setChecking] = useState(false)

  const retry = async () => {
    setChecking(true)
    if (await canReachServer()) window.location.reload()
    else setChecking(false)
  }

  return (
    <>
      <div className="contents" inert={!online}>{children}</div>
      {!online && (
        // Above toasts too, so nothing but the icon and the button is on screen.
        <div role="alert" className="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center gap-8 bg-background">
          <Unplug className="size-24 text-muted-foreground" strokeWidth={1.25} aria-hidden="true" />
          <span className="sr-only">No internet connection</span>
          <Button variant="outline" onClick={retry} disabled={checking}>
            {checking && <Loader2 className="animate-spin" aria-hidden="true" />}
            Retry
          </Button>
        </div>
      )}
    </>
  )
}
