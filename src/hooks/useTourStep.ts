import { useEffect } from 'react'
import { useTourContext } from '@/contexts/TourContext'

export function useTourStep(pageId: string) {
  const { signalPageReady } = useTourContext()

  useEffect(() => {
    signalPageReady()
  }, [pageId, signalPageReady])
}
