import { useState, useEffect } from 'react'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import RefundChoiceField from '@/components/orders/RefundChoiceField'
import { Checkbox } from '@/components/ui/checkbox'
import { itemName } from '@/components/orders/orderItem'
import ReturnMoneyBox from '@/components/orders/ReturnMoneyBox'
import { returnMoney } from '@/components/orders/returnMoney'
import type { RefundChoice, OrderResponse, ReturnItemRequest } from '@/services/orderService'

export interface OrderConfirmState {
  action: 'cancel' | 'return'
  refundChoice?: RefundChoice
  notes?: string
  returnItems?: ReturnItemRequest[]
}

interface OrderConfirmDialogProps {
  state: OrderConfirmState | null
  onOpenChange: (open: boolean) => void
  onConfirm: (state: OrderConfirmState) => void
  order: OrderResponse
}

function CancelForm({ paidAmount, onConfirm }: { paidAmount: number; onConfirm: (choice: RefundChoice) => void }) {
  const [refundChoice, setRefundChoice] = useState<RefundChoice>('REFUND')

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Cancel Order</AlertDialogTitle>
        <AlertDialogDescription>Cancel this order? This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      {paidAmount > 0 && <RefundChoiceField value={refundChoice} onChange={setRefundChoice} />}
      <AlertDialogFooter>
        <AlertDialogCancel>Keep order</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={() => onConfirm(refundChoice)}>Cancel Order</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

function ReturnForm({ order, onConfirm, onCancel }: { order: OrderResponse; onConfirm: (choice: RefundChoice, notes?: string, returnItems?: ReturnItemRequest[]) => void; onCancel: () => void }) {
  const { items } = order
  const [refundChoice, setRefundChoice] = useState<RefundChoice>('REFUND')
  const [notes, setNotes] = useState('')
  const [selectedItems, setSelectedItems] = useState<Record<string, { selected: boolean; quantity: number }>>({})

  useEffect(() => {
    const initial: Record<string, { selected: boolean; quantity: number }> = {}
    items.forEach(item => {
      if (item.returnableQuantity > 0) {
        initial[item.id] = { selected: true, quantity: item.returnableQuantity }
      }
    })
    setSelectedItems(initial)
  }, [items])

  const returnableItems = items.filter(i => i.returnableQuantity > 0)
  const allSelected = returnableItems.length > 0 && returnableItems.every(i => selectedItems[i.id]?.selected)
  const selectedCount = Object.values(selectedItems).filter(v => v.selected).length

  const goods = returnableItems.reduce((sum, i) => sum + (selectedItems[i.id]?.selected ? Math.round(i.unitPrice * selectedItems[i.id].quantity * 100) / 100 : 0), 0)
  const { giveBack } = returnMoney(order, goods)

  const toggleAll = () => {
    const newVal = !allSelected
    const updated: Record<string, { selected: boolean; quantity: number }> = {}
    items.forEach(item => {
      if (item.returnableQuantity > 0) {
        updated[item.id] = { selected: newVal, quantity: item.returnableQuantity }
      }
    })
    setSelectedItems(updated)
  }

  const toggleItem = (id: string) => {
    setSelectedItems(prev => ({
      ...prev,
      [id]: { ...prev[id], selected: !prev[id]?.selected }
    }))
  }

  const setQuantity = (id: string, qty: number, max: number) => {
    const clamped = Math.max(1, Math.min(qty, max))
    setSelectedItems(prev => ({
      ...prev,
      [id]: { ...prev[id], quantity: clamped }
    }))
  }

  const handleConfirm = () => {
    const returnItems: ReturnItemRequest[] = []
    Object.entries(selectedItems).forEach(([id, { selected, quantity }]) => {
      if (selected) {
        returnItems.push({ orderItemId: id, quantity })
      }
    })
    onConfirm(refundChoice, notes || undefined, returnItems.length > 0 ? returnItems : undefined)
  }

  return (
    <AlertDialogContent className="sm:max-w-lg">
      <AlertDialogHeader>
        <AlertDialogTitle>Return Order</AlertDialogTitle>
        <AlertDialogDescription>
          Select items to return.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <div className="space-y-3 p-1 max-h-[60vh] overflow-y-auto">
        {returnableItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 pb-1 border-b">
              <Checkbox checked={allSelected} onCheckedChange={toggleAll} id="select-all-return" />
              <Label htmlFor="select-all-return" className="text-xs font-medium cursor-pointer">Select all ({returnableItems.length} items)</Label>
            </div>
            {returnableItems.map(item => {
              const sel = selectedItems[item.id]
              return (
                <div key={item.id} className="flex items-center gap-3 py-1.5">
                  <Checkbox
                    checked={sel?.selected ?? false}
                    onCheckedChange={() => toggleItem(item.id)}
                    id={`ret-${item.id}`}
                  />
                  <div className="flex-1 min-w-0">
                    <Label htmlFor={`ret-${item.id}`} className="text-sm font-medium cursor-pointer truncate block">{itemName(item)}</Label>
                    <p className="text-xs text-muted-foreground">{item.productItemCode && `${item.productItemCode} · `}{item.returnableQuantity} available</p>
                  </div>
                  {sel?.selected && (
                    <div className="flex items-center gap-1">
                      <Label htmlFor={`ret-qty-${item.id}`} className="text-xs text-muted-foreground">Qty:</Label>
                      <Input step="any"
                        id={`ret-qty-${item.id}`}
                        type="number"
                        min={1}
                        max={item.returnableQuantity}
                        value={sel.quantity}
                        onChange={e => setQuantity(item.id, parseFloat(e.target.value) || 1, item.returnableQuantity)}
                        className="w-16 h-7 text-xs"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {returnableItems.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">No items available for return.</p>
        )}

        {selectedCount > 0 && <ReturnMoneyBox order={order} goods={goods} />}
        {giveBack > 0 && <RefundChoiceField value={refundChoice} onChange={setRefundChoice} />}
        <div className="space-y-1.5">
          <Label htmlFor="returnNotes">Notes (optional)</Label>
          <Input
            id="returnNotes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason for return..."
          />
        </div>
      </div>

      <AlertDialogFooter>
        <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={selectedCount === 0}>
          Return {selectedCount > 0 ? `${selectedCount} item${selectedCount > 1 ? 's' : ''}` : 'Order'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

export default function OrderConfirmDialog({ state, onOpenChange, onConfirm, order }: OrderConfirmDialogProps) {
  const handleReturnConfirm = (choice: RefundChoice, notes?: string, returnItems?: ReturnItemRequest[]) => {
    if (!state) return
    onConfirm({ ...state, refundChoice: choice, notes, returnItems })
  }

  if (!state) {
    return (
      <AlertDialog open={false} onOpenChange={onOpenChange}>
        <div />
      </AlertDialog>
    )
  }

  return (
    <AlertDialog open={true} onOpenChange={onOpenChange}>
      {state.action === 'return'
        ? <ReturnForm order={order} onConfirm={handleReturnConfirm} onCancel={() => onOpenChange(false)} />
        : <CancelForm paidAmount={order.paidAmount - order.billDiscount} onConfirm={(refundChoice) => onConfirm({ ...state, refundChoice })} />}
    </AlertDialog>
  )
}
