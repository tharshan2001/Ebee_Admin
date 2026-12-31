import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAuth } from '@/contexts/AuthContext'
import { assistantService } from '@/services/assistantService'
import BeeMascot from './BeeMascot'
import BuzzButton from './BuzzButton'
import { useConversation } from './useConversation'

const AssistantPanel = lazy(() => import('./AssistantPanel'))

const SHORTCUT = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘J' : 'Ctrl J'

/** Floating button and side panel. Renders nothing unless the server has the assistant switched on. */
export default function MrBuzz() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
  const navigate = useNavigate()
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const { turns, busy, send, setAction, setForm, reset } = useConversation()
  const available = isAdmin && enabled

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    assistantService.isEnabled()
      .then(on => { if (!cancelled) setEnabled(on) })
      // An older backend, or no connection: leave the button out.
      .catch(() => { if (!cancelled) setEnabled(false) })
    return () => { cancelled = true }
  }, [isAdmin, user?.id])

  useEffect(() => {
    if (!available) return
    const toggle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        setOpen(value => !value)
      }
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [available])

  const openPage = (route: string) => {
    setOpen(false)
    navigate(route)
  }

  if (!available) return null

  return (
    <>
      {createPortal(<BuzzButton shortcut={SHORTCUT} onClick={() => setOpen(true)} />, document.body)}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 data-[side=right]:w-[460px] data-[side=right]:sm:max-w-[460px]">
          <SheetHeader className="flex-row items-center gap-3 border-b border-border pr-12">
            <BeeMascot head className="h-9" />
            <div className="min-w-0 flex-1">
              <SheetTitle>Mr. Buzz</SheetTitle>
              <SheetDescription className="text-xs">Asks before it changes anything</SheetDescription>
            </div>
            {turns.length > 0 && <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={reset} disabled={busy}>New chat</Button>}
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col pt-3">
            <Suspense fallback={null}>
              <AssistantPanel turns={turns} busy={busy} onSend={send} onOpen={openPage} onAction={setAction} onForm={setForm} />
            </Suspense>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
