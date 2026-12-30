import { useState } from 'react'
import { XIcon } from 'lucide-react'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { RollingCount } from '@/components/ui/rolling-count'
import ExtraDiscount from './ExtraDiscount'
import type { Picture } from './PicturePreview'
import QuantityStepper from './QuantityStepper'
import type { OrderLine } from './orderFormTypes'
import { money, ownDiscount, type PricedLine } from './orderPricing'

interface Props {
  line: OrderLine
  row: PricedLine | undefined
  shortages: string[]
  showDiscounts: boolean
  beforeVat: boolean
  onChange: (patch: Partial<OrderLine>) => void
  onRemove: () => void
  onPicture: (picture: Picture) => void
  priceWith: (value: number) => Promise<number>
}

export default function OrderLineRow({ line, row, shortages, showDiscounts, beforeVat, onChange, onRemove, onPicture, priceWith }: Props) {
  const own = ownDiscount(line.product)
  const list = row ? row.listUnitPrice * line.quantity : 0
  const pictureBox = 'grid size-11 place-items-center overflow-hidden rounded-md border border-border bg-background'
  const picture = <ImageWithFallback src={line.imageUrl} alt="" className="size-full object-contain" fallbackClassName="size-4 text-muted-foreground" />

  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)_auto_112px_28px] items-center gap-4 py-2.5">
      {line.imageUrl ? (
        <button type="button" aria-label={`Enlarge picture of ${line.name}`} className={`${pictureBox} transition-colors hover:border-ring`} onClick={() => onPicture({ src: line.imageUrl!, title: line.name })}>
          {picture}
        </button>
      ) : <span className={pictureBox}>{picture}</span>}

      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{line.name}</p>
        <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span className="tabular-nums">{row ? `${money(row.unitPrice)} each` : '…'}</span>
          {own && <span>Product discount {own}</span>}
          {!!line.units?.length && (
            <select
              aria-label={`Sell ${line.name} by`}
              data-testid="line-pack-select"
              value={line.unitId ?? ''}
              onChange={e => onChange({ unitId: e.target.value || undefined })}
              className="h-6 rounded-md border border-border bg-background px-1.5 text-xs text-foreground"
            >
              <option value="">Single</option>
              {line.units.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
          )}
        </div>
        {line.combo && <ComboDetails line={line} onChange={onChange} />}
        {showDiscounts && line.product && (
          <ExtraDiscount line={line} beforeVat={beforeVat} priceWith={priceWith} onChange={extraDiscount => onChange({ extraDiscount })} />
        )}
        {shortages.map(text => <p key={text} className="mt-1.5 text-xs text-destructive" role="alert">{text}</p>)}
      </div>

      <QuantityStepper label={line.name} whole={line.type === 'combo'} quantity={line.quantity} onChange={quantity => onChange({ quantity })} />

      <div className="text-right text-sm font-medium tabular-nums">
        {row && list - row.subtotal > 0.005 && <s className="block text-xs font-normal text-muted-foreground">{money(list)}</s>}
        {row ? <RollingCount value={money(row.subtotal)} /> : '…'}
      </div>

      <button type="button" aria-label={`Remove ${line.name}`} onClick={onRemove} className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive">
        <XIcon className="size-4" />
      </button>
    </div>
  )
}

function ComboDetails({ line, onChange }: { line: OrderLine; onChange: Props['onChange'] }) {
  const [open, setOpen] = useState(false)
  const combo = line.combo!
  const free = combo.rule?.ruleType === 'FREE_PRODUCT' ? combo.rule : null
  const textButton = 'font-medium text-brand-green-deep hover:underline'
  return (
    <div className="mt-1 text-xs text-muted-foreground">
      <button type="button" className={textButton} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide' : 'Show'} the {combo.items.length} {combo.items.length === 1 ? 'product' : 'products'} in it
      </button>
      {open && (
        <ul className="mt-1 animate-row-enter">
          {combo.items.map(i => <li key={i.id}>{i.productName} × {i.quantity}</li>)}
        </ul>
      )}
      {free && (
        <p className="mt-1">
          {line.applyFreeProductAsDiscount ? `${money(free.freeProductPrice ?? 0)} off in place of ${free.freeProductName}` : `Free with it: ${free.freeProductName}`}{' '}
          <button type="button" className={textButton} onClick={() => onChange({ applyFreeProductAsDiscount: !line.applyFreeProductAsDiscount })}>
            {line.applyFreeProductAsDiscount ? 'Give the product' : 'Take its price off instead'}
          </button>
        </p>
      )}
    </div>
  )
}
