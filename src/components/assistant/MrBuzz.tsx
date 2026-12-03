import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAuth } from '@/contexts/AuthContext'
import { assistantService, type AssistantSuggestion, type PurchasePreview } from '@/services/assistantService'
import buzzHead from '@/assets/buzz-head.png'
import AssistantPanel, { type Turn } from './AssistantPanel'
import { errorMessage } from './errorMessage'

const SHORTCUT = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘J' : 'Ctrl J'

/** Header button and side panel. Renders nothing unless the server has the assistant switched on. */
export default function MrBuzz() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
  const navigate = useNavigate()
  const [starters, setStarters] = useState<AssistantSuggestion[] | null>(null)
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const nextId = useRef(0)
  const available = isAdmin && starters !== null
  const busy = turns.some(t => !t.reply && !t.error)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    assistantService.getHome()
      .then(home => { if (!cancelled) setStarters(home.enabled ? home.suggestions : null) })
      // An older backend, or no connection: leave the button out.
      .catch(() => { if (!cancelled) setStarters(null) })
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

  const ask = useCallback(async (question: { text: string } | { id: string; label: string }) => {
    const id = ++nextId.current
    const asked = 'id' in question ? question.label : question.text
    setTurns(list => [...list, { id, question: asked }])
    const finish = (result: Partial<Turn>) => setTurns(list => list.map(t => (t.id === id ? { ...t, ...result } : t)))
    try {
      finish({ reply: await assistantService.ask('id' in question ? { id: question.id } : { text: question.text }) })
    } catch (err) {
      finish({ error: errorMessage(err, "Mr. Buzz couldn't answer just now. Try again.") })
    }
  }, [])

  const setPurchase = (turnId: number, purchase: PurchasePreview | null) =>
    setTurns(list => list.map(t => (t.id === turnId ? { ...t, purchase } : t)))

  const openPage = (route: string) => {
    setOpen(false)
    navigate(route)
  }

  if (!available) return null

  return (
    <>
      <Button variant="outline" size="sm" className="mr-3 h-9 gap-2 pl-1.5" onClick={() => setOpen(true)} aria-keyshortcuts="Meta+J Control+J">
        <img src={buzzHead} alt="" className="h-6 w-6 object-contain" />
        Ask Mr. Buzz
        <kbd className="font-sans text-xs text-muted-foreground">{SHORTCUT}</kbd>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 data-[side=right]:w-[400px] data-[side=right]:sm:max-w-[400px]">
          <SheetHeader className="flex-row items-center gap-3 border-b border-border">
            <img src={buzzHead} alt="" className="h-9 w-9 object-contain" />
            <div>
              <SheetTitle>Mr. Buzz</SheetTitle>
              <SheetDescription className="text-xs">Answers, explains and prepares purchases</SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col pt-3">
            <AssistantPanel turns={turns} starters={starters} busy={busy} onAsk={ask} onOpen={openPage} onPurchase={setPurchase} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
