import { useId, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import type { PaymentAccount } from '@/services/financeService'
import { cn } from '@/lib/utils'
import type { PaymentState, PayWay, PayWhen } from './orderFormTypes'
import type { Picture } from './PicturePreview'
import { money } from './orderPricing'

const WHEN: Array<{ value: Exclude<PayWhen, ''>; label: string; hint: string }> = [
  { value: 'delivery', label: 'On delivery', hint: 'The driver collects it' },
  { value: 'now', label: 'Paid now', hint: 'Cash, transfer, card or cheque' },
  { value: 'credit', label: 'On credit', hint: 'The customer pays later' },
]
const WAYS: Array<{ value: PayWay; label: string }> = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CARD_PAYMENT', label: 'Card' },
  { value: 'CHEQUE', label: 'Cheque' },
]

export interface PaymentErrors { when?: string; way?: string; amount?: string; cheque?: string; proof?: string }

interface Props {
  payment: PaymentState
  onChange: (patch: Partial<PaymentState>) => void
  /** What the amount box shows, and what it comes to. */
  amountText: string
  received: number
  toPay: number | undefined
  errors: PaymentErrors
  accounts: PaymentAccount[]
  /** Account id for each way of paying. */
  defaults: Record<string, string>
  onPicture: (picture: Picture) => void
}

const choice = 'rounded-lg border border-border bg-background text-left transition-[border-color,box-shadow] hover:border-ring/60 aria-checked:border-ring aria-checked:shadow-[inset_0_0_0_1px_var(--ring)]'

/** Arrow keys move between the choices, as in any radio group. */
function moveChoice(e: React.KeyboardEvent<HTMLDivElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]')]
  const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]
  next.focus()
  next.click()
}

function FieldError({ children }: { children?: string }) {
  return children ? <p data-order-error className="mt-1.5 animate-row-enter text-xs text-destructive" role="alert">{children}</p> : null
}

export default function PaymentSection({ payment, onChange, amountText, received, toPay, errors, accounts, defaults, onPicture }: Props) {
  const ids = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [choosingAccount, setChoosingAccount] = useState(false)
  const { when, part, way, proof } = payment
  const taking = when === 'now' || (when === 'credit' && part)
  const account = accounts.find(a => a.id === (payment.accountId || defaults[way]))
  const tooMuch = toPay != null && received > toPay + 0.005

  const chooseFile = (file: File | undefined) => {
    if (file) onChange({ proof: { file, url: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' } })
  }

  return (
    <>
      <div role="radiogroup" aria-label="When the customer pays" className="grid grid-cols-3 gap-2" onKeyDown={moveChoice}>
        {WHEN.map((w, i) => (
          <button
            key={w.value}
            type="button"
            role="radio"
            aria-checked={when === w.value}
            tabIndex={when === w.value || (!when && i === 0) ? 0 : -1}
            data-testid={`pay-${w.value}`}
            className={cn(choice, 'px-3.5 py-2.5')}
            onClick={() => { setChoosingAccount(false); onChange({ when: w.value, part: false, way: '', amount: null, accountId: '', proof: null }) }}
          >
            <span className="block text-sm font-medium">{w.label}</span>
            <span className="block text-xs text-muted-foreground">{w.hint}</span>
          </button>
        ))}
      </div>
      <FieldError>{errors.when}</FieldError>

      {when === 'credit' && !part && (
        <button type="button" className="order-link mt-4" onClick={() => onChange({ part: true })}>Customer is paying part of it now</button>
      )}

      {taking && (
        <div key={when} className="mt-4 grid animate-row-enter gap-4">
          <div>
            <p id={`${ids}-way`} className="mb-1.5 text-xs text-muted-foreground">How are they paying?</p>
            <div role="radiogroup" aria-labelledby={`${ids}-way`} className="flex flex-wrap gap-2" onKeyDown={moveChoice}>
              {WAYS.map((w, i) => (
                <button
                  key={w.value}
                  type="button"
                  role="radio"
                  aria-checked={way === w.value}
                  tabIndex={way === w.value || (!way && i === 0) ? 0 : -1}
                  className={cn(choice, 'h-10 px-3.5 text-sm')}
                  // A slip or an account belongs to the way it was chosen for.
                  onClick={() => { setChoosingAccount(false); onChange({ way: w.value, accountId: '', proof: null }) }}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <FieldError>{errors.way}</FieldError>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <div>
              <label htmlFor={`${ids}-amount`} className="mb-1.5 block text-xs text-muted-foreground">Amount received (LKR)</label>
              <Input
                id={`${ids}-amount`}
                data-testid="paid-amount-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={amountText}
                aria-invalid={tooMuch || !!errors.amount}
                onChange={e => onChange({ amount: e.target.value })}
              />
              {tooMuch ? (
                <p className="mt-1.5 text-xs text-destructive" role="alert">More than there is to pay, {money(toPay)}.</p>
              ) : errors.amount ? <FieldError>{errors.amount}</FieldError> : way && accounts.length > 0 && (
                choosingAccount ? (
                  <select
                    autoFocus
                    aria-label="Goes into"
                    data-testid="order-account-select"
                    value={account?.id ?? ''}
                    onChange={e => { onChange({ accountId: e.target.value }); setChoosingAccount(false) }}
                    onBlur={() => setChoosingAccount(false)}
                    className="mt-1.5 h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
                  >
                    {!account && <option value="">Default account</option>}
                    {accounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.bankName ? `, ${a.bankName}` : ''}</option>)}
                  </select>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Goes into {account?.name ?? 'the default account'}{' '}
                    <button type="button" className="order-link ml-1 !text-xs" onClick={() => setChoosingAccount(true)}>Change</button>
                  </p>
                )
              )}
            </div>

            {way === 'CHEQUE' && (
              <div>
                <label htmlFor={`${ids}-cheque`} className="mb-1.5 block text-xs text-muted-foreground">Cheque number</label>
                <Input id={`${ids}-cheque`} value={payment.chequeNumber} aria-invalid={!!errors.cheque} onChange={e => onChange({ chequeNumber: e.target.value })} />
                <FieldError>{errors.cheque}</FieldError>
              </div>
            )}

            {(way === 'BANK_TRANSFER' || way === 'CARD_PAYMENT') && (
              <div className="min-w-0">
                <p className="mb-1.5 text-xs text-muted-foreground">Slip or receipt</p>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*,.pdf"
                  aria-label="Slip or receipt"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={e => { chooseFile(e.target.files?.[0]); e.target.value = '' }}
                />
                {proof ? (
                  <div className="flex items-center gap-3">
                    {proof.url && (
                      <button type="button" aria-label="Enlarge the slip" className="size-14 shrink-0 overflow-hidden rounded-md border border-border hover:border-ring" onClick={() => onPicture({ src: proof.url, title: proof.file.name })}>
                        <img src={proof.url} alt="" className="size-full object-cover" />
                      </button>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm">{proof.file.name}</p>
                      <button type="button" className="order-link" onClick={() => onChange({ proof: null })}>Remove</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="order-link flex h-10 items-center" onClick={() => fileInput.current?.click()}>Choose a photo or PDF</button>
                )}
                <FieldError>{errors.proof}</FieldError>
              </div>
            )}
          </div>

          {when === 'credit' && (
            <button type="button" className="order-link justify-self-start" onClick={() => onChange({ part: false, way: '', amount: null, accountId: '', proof: null })}>Nothing is being paid now</button>
          )}
        </div>
      )}
    </>
  )
}
