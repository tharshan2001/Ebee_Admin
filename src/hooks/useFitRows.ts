import { useEffect, useState } from 'react'

/**
 * How many table rows fit in an element without scrolling. Attach `ref` to a box whose height comes
 * from the layout (flex-1 min-h-0), holding the table. The tallest row counts, so a page with some
 * taller rows still fits. Rows that are on every page, such as an opening balance, carry `data-fixed`.
 *
 * Without the ref, the number of rows is `initial`.
 */
export function useFitRows(initial = 8, fallbackRowHeight = 57) {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [rows, setRows] = useState(initial)

  useEffect(() => {
    if (!element) return
    const measure = () => {
      const header = element.querySelector('thead')?.offsetHeight ?? 40
      const heights = (selector: string) => [...element.querySelectorAll<HTMLElement>(selector)].map(tr => tr.offsetHeight)
      const row = Math.max(...heights('tbody tr:not([data-fixed])'), 0) || fallbackRowHeight
      const fixed = heights('tr[data-fixed]').reduce((sum, h) => sum + h, 0)
      setRows(Math.max(Math.floor((element.clientHeight - header - fixed) / row), 3))
    }
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    const content = new MutationObserver(measure)
    content.observe(element, { childList: true, subtree: true })
    return () => { resize.disconnect(); content.disconnect() }
  }, [element, fallbackRowHeight])

  return { ref: setElement, rows }
}
