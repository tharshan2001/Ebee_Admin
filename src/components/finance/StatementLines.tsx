import { TablePager } from '@/components/finance/TablePager'
import { DataTable } from '@/components/ui/data-table'
import { Skeleton } from '@/components/ui/skeleton'
import { TableCell, TableRow } from '@/components/ui/table'
import { useServerPage } from '@/hooks/useServerPage'
import { financeService } from '@/services/financeService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const TXN_LABEL: Record<string, string> = {
  OPENING: 'Opening balance', CUSTOMER_RECEIPT: 'Customer payment', CUSTOMER_REFUND: 'Customer refund',
  SUPPLIER_PAYMENT: 'Supplier payment', EXPENSE: 'Expense', COMMISSION_PAYOUT: 'Commission payout',
  TRANSFER: 'Transfer', CHEQUE_DEPOSIT: 'Cheque deposit', OWNER_DEPOSIT: 'Owner deposit',
  OWNER_WITHDRAWAL: 'Owner withdrawal', ADJUSTMENT: 'Adjustment', VAT_PAYMENT: 'VAT payment',
  SUPPLIER_REFUND: 'Supplier refund',
}

/** An account's money in and out over a period, oldest first, a page at a time. */
export function StatementLines({ accountId, from, to }: { accountId: string; from: string; to: string }) {
  const { ref, result, loading, pager } = useServerPage(
    (page, size) => financeService.statement(accountId, from, to, page, size),
    [accountId, from, to].join('|'), "Couldn't load the statement")

  return (
    <div>
      <div ref={ref} className="h-[50vh] overflow-y-auto">
        {loading ? (
          <div className="space-y-2 py-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-7 w-full" />)}</div>
        ) : result && (
          <DataTable
            rows={result.page.content}
            getRowKey={(l) => l.id}
            bodyPrefix={
              <TableRow data-fixed className="bg-muted/30">
                <TableCell colSpan={4} className="text-xs text-muted-foreground">Balance before {result.from}</TableCell>
                <TableCell className="text-right tabular-nums text-xs">{money(result.openingBalance)}</TableCell>
              </TableRow>
            }
            footer={
              <TableRow data-fixed className="bg-muted/30">
                <TableCell colSpan={4} className="text-xs font-medium">Balance at the end of {result.to}</TableCell>
                <TableCell className="text-right tabular-nums text-xs font-medium">{money(result.closingBalance)}</TableCell>
              </TableRow>
            }
            empty={<div className="py-6 text-center text-xs text-muted-foreground">No money moved in this period.</div>}
            columns={[
              { id: 'date', header: 'Date', className: 'text-xs whitespace-nowrap', cell: (l) => l.date },
              {
                id: 'what', header: 'What', className: 'text-xs',
                cell: (l) => (
                  <>
                    <span className="font-medium">{TXN_LABEL[l.type] ?? l.type}</span>
                    {l.description && <span className="text-muted-foreground"> · {l.description}</span>}
                  </>
                ),
              },
              { id: 'in', header: 'In', align: 'right', className: 'tabular-nums text-xs text-emerald-700', cell: (l) => (l.direction === 'IN' ? money(l.amount) : '') },
              { id: 'out', header: 'Out', align: 'right', className: 'tabular-nums text-xs text-destructive', cell: (l) => (l.direction === 'OUT' ? money(l.amount) : '') },
              { id: 'balance', header: 'Balance', align: 'right', className: 'tabular-nums text-xs', cell: (l) => money(l.balanceAfter) },
            ]}
          />
        )}
      </div>
      <TablePager {...pager} />
    </div>
  )
}
