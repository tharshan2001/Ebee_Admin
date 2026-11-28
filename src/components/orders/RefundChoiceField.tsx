import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import type { RefundChoice } from '@/services/orderService'

/** What happens to money the customer has already paid. */
export default function RefundChoiceField({ value, onChange }: { value: RefundChoice; onChange: (choice: RefundChoice) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="refundChoice">Refund Method</Label>
      <Select value={value} onValueChange={(v) => onChange(v as RefundChoice)}>
        <SelectTrigger id="refundChoice">
          <SelectValue>{value === 'REFUND' ? 'Refund' : 'Credit as Advance'}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="REFUND">Refund</SelectItem>
          <SelectItem value="CREDIT_ADVANCE">Credit as Advance</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
