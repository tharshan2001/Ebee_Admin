import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { Package, PackageX, ShoppingCart, Truck, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { marks, type Deck, type Kind, type Problem } from './deck'
import { NAMES } from './names'

const LOOKS: Record<Kind, { icon: LucideIcon; color: string }> = {
  failed: { icon: PackageX, color: '[--mark:var(--destructive)]' },
  orders: { icon: ShoppingCart, color: '[--mark:var(--color-blue-600)]' },
  driver: { icon: Truck, color: '[--mark:var(--color-violet-600)]' },
  stock: { icon: Package, color: '[--mark:var(--color-amber-500)]' },
}
const EASE = [0.22, 1, 0.36, 1] as const

interface Move { open: boolean; way: 1 | -1 }

function Mark({ problem, n, at, of, chosen, move, onPick }: { problem: Problem; n: number; at: number; of: number; chosen: boolean; move: Move; onPick: () => void }) {
  const here = useIsPresent()
  const reduce = useReducedMotion()
  const { open } = move
  const { icon: Icon, color } = LOOKS[problem.kind]
  return (
    <motion.button
      type="button"
      data-mark={here || undefined}
      aria-label={`${NAMES[problem.kind].one}, ${at + 1} of ${of}`}
      aria-pressed={chosen}
      aria-hidden={!open || !here || undefined}
      disabled={!open || !here}
      onClick={onPick}
      className={cn('attention-mark absolute top-[5px] left-[5px] grid size-6 place-items-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring', color, !open && 'pointer-events-none')}
      custom={move}
      variants={{
        enter: ({ open, way }: Move) => open ? { x: (n + way) * 32, scale: 0.9, opacity: 0 } : { x: n * 15, scale: 0.4, opacity: 0 },
        // The one leaving stays in front of the rest while it goes.
        leave: ({ open, way }: Move) => ({ ...(open ? { x: way > 0 ? -32 : 96 } : { scale: 0.4 }), opacity: 0, zIndex: 5, transition: { duration: reduce ? 0 : 0.26, zIndex: { duration: 0 } } }),
      }}
      initial="enter"
      animate={{ x: n * (open ? 32 : 15), scale: open && !chosen ? 0.9 : 1, opacity: open && !chosen ? 0.65 : 1, zIndex: 4 - n }}
      exit="leave"
      transition={{ duration: reduce ? 0 : 0.34, ease: EASE, zIndex: { duration: 0 } }}
    >
      <Icon className="size-[13px]" aria-hidden="true" />
    </motion.button>
  )
}

/** Up to three round icons. Closed, the front one is the problem that opens; open, they sit around the one shown. */
export default function AttentionMarks({ deck, open, onPick }: { deck: Deck; open: boolean; onPick: (at: number) => void }) {
  const move: Move = { open, way: deck.way }
  return (
    <AnimatePresence initial={false} custom={move}>
      {marks(deck, open).map((at, n) => (
        <Mark key={deck.problems[at].id} problem={deck.problems[at]} n={n} at={at} of={deck.problems.length} chosen={at === deck.at} move={move} onPick={() => onPick(at)} />
      ))}
    </AnimatePresence>
  )
}
