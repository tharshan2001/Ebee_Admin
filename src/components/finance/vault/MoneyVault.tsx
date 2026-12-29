import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import bundlePicture from '@/assets/finance/brick.webp'
import safePicture from '@/assets/finance/safe.webp'
import { cn } from '@/lib/utils'
import { lkr, type Money, type Pile } from './money'
import { createVault } from './vault'
import './vault.css'

const PILES: Record<Pile, { label: string; to: string }> = {
  owedToUs: { label: 'Customers owe us', to: '/customer-money' },
  cash: { label: 'Cash and bank', to: '/finance/accounts' },
  suppliers: { label: 'We owe suppliers', to: '/supplier-dues' },
  vat: { label: 'VAT due', to: '/finance/vat' },
}
/** Where each pile stands across the scene, in percent. */
const WITH_VAT: [Pile, number][] = [['owedToUs', 14], ['cash', 42], ['suppliers', 70.5], ['vat', 89.5]]
const WITHOUT_VAT: [Pile, number][] = [['owedToUs', 17], ['cash', 47], ['suppliers', 82]]

interface Props {
  money: Money
  /** Part of what customers owe, or null when it isn't known. */
  overdue: number | null
  showVat: boolean
}

/** Where the money is: owed to us on the left, ours in the safe, owed by us on the right. */
export default function MoneyVault({ money, overdue, showVat }: Props) {
  const root = useRef<HTMLElement>(null)
  const vault = useRef<ReturnType<typeof createVault> | null>(null)
  const { owedToUs, cash, suppliers, vat } = money

  useLayoutEffect(() => {
    const created = createVault(root.current!)
    vault.current = created
    return () => created.stop()
  }, [showVat])

  useLayoutEffect(() => { vault.current?.play({ owedToUs, cash, suppliers, vat }) }, [owedToUs, cash, suppliers, vat, showVat])

  const note = (pile: Pile) => {
    if (pile === 'owedToUs' && overdue) return `${lkr(overdue)} over 30 days old`
    if (pile === 'cash' && cash <= 0) return cash < 0 ? 'Overdrawn' : 'The safe is empty'
    return null
  }

  return (
    <section ref={root} aria-label="Where the money is" data-testid="finance-position" className="vault">
      <div aria-hidden="true">
        <div className="floor" />
        {(showVat ? WITH_VAT : WITHOUT_VAT).map(([pile, x]) => (
          <div key={pile} className="spot" style={{ left: `${x}%` }}>
            {pile === 'cash' ? <div className="safe" data-part="safe" style={{ backgroundImage: `url(${safePicture})` }} /> : <div className="shade" />}
            <div className={cn('pile', pile !== 'cash' && 'owed')} data-pile={pile} style={{ '--bundle': `url(${bundlePicture})` } as CSSProperties} />
          </div>
        ))}
        <div className="air" data-part="air" style={{ '--bundle': `url(${bundlePicture})` } as CSSProperties} />
      </div>
      {(showVat ? WITH_VAT : WITHOUT_VAT).map(([pile, x]) => (
        <Link key={pile} to={PILES[pile].to} style={{ left: `${x}%` }} className="group absolute top-4 -translate-x-1/2 whitespace-nowrap text-center">
          <span className="block text-xs text-neutral-600 underline-offset-2 group-hover:underline">{PILES[pile].label}</span>
          <strong data-amount={pile} className={cn('block font-semibold tabular-nums', pile === 'cash' ? 'text-2xl leading-8' : 'text-lg leading-7', money[pile] < 0 && 'text-red-700')} />
          <span className={cn('block text-xs', pile === 'cash' && cash === 0 ? 'text-neutral-600' : 'text-red-700')}>{note(pile)}</span>
        </Link>
      ))}
      <p role="status" data-part="says" className="absolute bottom-3 left-4 text-xs font-medium text-neutral-700" />
      <p data-part="size" className="absolute bottom-3 right-4 text-xs text-neutral-600" />
    </section>
  )
}
