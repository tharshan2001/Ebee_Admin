import { useEffect, type ReactNode } from 'react'
import { installSoundDelegate } from '@/lib/sound/delegate'

/** Mount once near the root. Turns on interface sounds for everything beneath the document. */
export function SoundProvider({ children }: { children: ReactNode }) {
  useEffect(() => installSoundDelegate(), [])
  return <>{children}</>
}
