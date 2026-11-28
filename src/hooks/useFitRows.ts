import { useEffect, useState } from 'react'

/**
 * How many table rows fit in an element without scrolling. Attach `ref` to a box whose height comes
 * from the layout (flex-1 min-h-0), holding the table.
 */
export function useFitRows(fallbackRowHeight = 57) {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [rows, setRows] = useState(8)

  useEffect(() => {
    if (!element) return
    const measure = () => {
      const header = element.querySelector('thead')?.offsetHeight ?? 40
      const row = element.querySelector<HTMLElement>('tbody tr')?.offsetHeight || fallbackRowHeight
      setRows(Math.max(Math.floor((element.clientHeight - header) / row), 3))
    }
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    const content = new MutationObserver(measure)
    content.observe(element, { childList: true, subtree: true })
    return () => { resize.disconnect(); content.disconnect() }
  }, [element, fallbackRowHeight])

  return { ref: setElement, rows }
}
