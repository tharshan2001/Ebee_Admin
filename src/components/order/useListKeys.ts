import { useEffect, useId, useState, type KeyboardEvent } from 'react'

interface Options {
  open: boolean
  setOpen: (open: boolean) => void
  /** One per option, in the order shown. */
  ids: string[]
  disabled?: (index: number) => boolean
  onPick: (index: number) => void
}

/** Arrow keys, Enter and Escape for a search box with a list under it (ARIA combobox). */
export function useListKeys({ open, setOpen, ids, disabled = () => false, onPick }: Options) {
  const listId = useId()
  const signature = ids.join('|')
  const [moved, setMoved] = useState({ signature: '', index: 0 })
  const enabled = ids.map((_, i) => i).filter(i => !disabled(i))
  // Until the arrows are used, the first option that can be chosen is highlighted.
  const active = moved.signature === signature && enabled.includes(moved.index) ? moved.index : enabled[0] ?? -1
  const expanded = open && ids.length > 0
  const optionId = (i: number) => `${listId}-${i}`
  const activeId = expanded && active >= 0 ? optionId(active) : undefined

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      if (!expanded || !enabled.length) return
      const step = e.key === 'ArrowDown' ? 1 : -1
      const next = enabled[(enabled.indexOf(active) + step + enabled.length) % enabled.length]
      setMoved({ signature, index: next })
    } else if (e.key === 'Enter' && activeId) {
      e.preventDefault()
      onPick(active)
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false)
    }
  }

  return {
    inputProps: {
      role: 'combobox',
      autoComplete: 'off',
      'aria-autocomplete': 'list' as const,
      'aria-expanded': expanded,
      'aria-controls': expanded ? listId : undefined,
      'aria-activedescendant': activeId,
      onKeyDown,
    },
    listProps: expanded ? { id: listId, role: 'listbox' } : {},
    optionProps: (i: number) => ({
      id: optionId(i),
      role: 'option',
      tabIndex: -1,
      'aria-selected': i === active,
      onMouseEnter: () => setMoved({ signature, index: i }),
    }),
    activeIndex: active,
  }
}
