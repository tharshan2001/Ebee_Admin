import { Fragment, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { usePageFailed } from '@/lib/pageLoad'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export interface DataTableColumn<T> {
  /** Stable key for the column. */
  id: string
  /** Header label. Use `srOnlyHeader` for an icon-only column such as row actions. */
  header: ReactNode
  /** What to show in this column for a row. */
  cell: (row: T, index: number) => ReactNode
  /** Numbers and money read best right-aligned. */
  align?: 'left' | 'right' | 'center'
  /** A width utility such as `w-24` or `w-[80px]`, applied to the header. */
  width?: string
  /** Extra classes for this column's cells, or a function of the row for conditional styling. */
  className?: string | ((row: T, index: number) => string | undefined)
  /** Extra classes for this column's header. */
  headClassName?: string
  /** Extra attributes for the header cell, e.g. a `data-tour` marker. */
  headProps?: HTMLAttributes<HTMLTableCellElement>
  /** Extra attributes for each cell in this column, e.g. a `title` or `data-tour` marker. */
  cellProps?: (row: T, index: number) => (HTMLAttributes<HTMLTableCellElement> & { [attr: `data-${string}`]: string | undefined }) | undefined
  /** Hides the visible label but keeps it for screen readers. */
  srOnlyHeader?: boolean
  /** Drop the column without removing it from the definition (a column-visibility toggle). */
  hidden?: boolean
}

const ALIGN = { left: '', right: 'text-right', center: 'text-center' } as const

export interface DataTableProps<T> extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  columns: DataTableColumn<T>[]
  rows: readonly T[]
  getRowKey: (row: T, index: number) => string | number
  /** Makes each row a link-like target. Clicks on buttons, links and inputs inside the row are ignored. */
  onRowClick?: (row: T) => void
  rowClassName?: (row: T, index: number) => string | undefined
  /** Extra attributes for a row, e.g. `data-testid`. */
  rowProps?: (row: T, index: number) => (HTMLAttributes<HTMLTableRowElement> & { [attr: `data-${string}`]: string | undefined }) | undefined
  /** Extra content under a row, such as an expanded detail. Return null/false when the row is closed. */
  expandedRow?: (row: T, index: number) => ReactNode
  /** A heading above a row, for the first row of each group. Return null for the others. */
  groupHeader?: (row: T, index: number) => ReactNode
  /** Show skeleton rows under the header while the first page loads. */
  loading?: boolean
  loadingRows?: number
  /** Shown instead of the table when there are no rows, usually an `EmptyState`. */
  empty?: ReactNode
  /** Rows shown before the data rows, e.g. an opening balance. Use `TableRow` and `TableCell`. */
  bodyPrefix?: ReactNode
  /** Footer rows (totals), rendered in a `TableFooter`. Cells inside should be `TableCell`s. */
  footer?: ReactNode
  /** Set to false when the table already sits inside a bordered card or panel. */
  frame?: boolean
  /** Classes for the inner `<table>`, e.g. a `min-w-[560px]`. */
  tableClassName?: string
  /** Classes for the wrapper around `<table>`; set `overflow-visible` to let the page scroll region own sticky headers. */
  tableContainerClassName?: string
}

const INTERACTIVE = 'button, a, input, select, textarea, label, [role="checkbox"], [role="switch"], [role="menuitem"]'

/**
 * The one table for the admin, modelled on the Orders list: a tinted uppercase header, `px-4 py-3`
 * cells, numbers right-aligned, in a softly bordered rounded frame. Define columns once and pass rows.
 * Use the `Table` primitives directly only for tables that are really forms (editable cells).
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  rowClassName,
  rowProps,
  expandedRow,
  groupHeader,
  loading = false,
  loadingRows = 6,
  empty,
  bodyPrefix,
  footer,
  frame = true,
  tableClassName,
  tableContainerClassName,
  className,
  ...rest
}: DataTableProps<T>) {
  const failed = usePageFailed()
  const visible = columns.filter(c => !c.hidden)
  const showEmpty = !loading && rows.length === 0 && !!empty

  const activate = (row: T) => (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return
    onRowClick?.(row)
  }
  const onKey = (row: T) => (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick?.(row)
  }

  return (
    <div className={cn(frame && 'overflow-hidden rounded-xl border border-border/50', className)} {...rest}>
      <Table className={tableClassName} containerClassName={tableContainerClassName}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {visible.map(col => (
              <TableHead key={col.id} {...col.headProps} className={cn(ALIGN[col.align ?? 'left'], col.width, col.headClassName, col.headProps?.className)}>
                {col.srOnlyHeader ? <span className="sr-only">{col.header}</span> : col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: loadingRows }).map((_, i) => (
              <TableRow key={i} className="hover:bg-transparent">
                <TableCell colSpan={visible.length}><Skeleton className="h-6 w-full" /></TableCell>
              </TableRow>
            ))
          ) : showEmpty ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={visible.length} className="px-6 py-8 text-center">
                {failed ? <p className="text-sm text-muted-foreground">Couldn’t load this</p> : empty}
              </TableCell>
            </TableRow>
          ) : (
            <>
              {bodyPrefix}
              {rows.map((row, index) => {
                const heading = groupHeader?.(row, index)
                return (
                <Fragment key={getRowKey(row, index)}>
                {heading ? (
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableCell colSpan={visible.length} className="py-2 text-sm font-semibold">{heading}</TableCell>
                  </TableRow>
                ) : null}
                <TableRow
                  {...rowProps?.(row, index)}
                  {...(onRowClick ? { onClick: activate(row), onKeyDown: onKey(row), tabIndex: 0 } : {})}
                  className={cn(onRowClick && 'cursor-pointer focus-visible:bg-gray-50 focus-visible:outline-none', rowClassName?.(row, index))}
                >
                  {visible.map(col => (
                    <TableCell key={col.id} {...col.cellProps?.(row, index)} className={cn(ALIGN[col.align ?? 'left'], typeof col.className === 'function' ? col.className(row, index) : col.className)}>
                      {col.cell(row, index)}
                    </TableCell>
                  ))}
                </TableRow>
                {expandedRow?.(row, index) ? (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={visible.length}>{expandedRow(row, index)}</TableCell>
                  </TableRow>
                ) : null}
                </Fragment>
                )
              })}
            </>
          )}
        </TableBody>
        {footer && <TableFooter>{footer}</TableFooter>}
      </Table>
    </div>
  )
}
