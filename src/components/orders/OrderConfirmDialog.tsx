import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'

export interface OrderConfirmState {
  action: 'cancel' | 'return' | 'status'
  status?: string
}

interface OrderConfirmDialogProps {
  state: OrderConfirmState | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export default function OrderConfirmDialog({ state, onOpenChange, onConfirm }: OrderConfirmDialogProps) {
  return (
    <AlertDialog open={!!state} onOpenChange={onOpenChange}>
      {state && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {state.action === 'cancel' ? 'Cancel Order' : state.action === 'return' ? 'Return Order' : 'Change Status'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {state.action === 'cancel'
                ? 'Are you sure you want to cancel this order?'
                : state.action === 'return'
                  ? 'Are you sure you want to return this order? A refund will be processed.'
                  : `Change order status to ${state.status}?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={state.action === 'cancel' || state.action === 'return' ? 'destructive' : 'default'}
              onClick={onConfirm}
            >
              {state.action === 'cancel' ? 'Cancel Order' : state.action === 'return' ? 'Return Order' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}
