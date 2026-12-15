import { useEffect } from 'react'
import { Command, CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'

export interface NavSearchPage {
  name: string
  href: string
  section: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
}

/** Jump to any page the signed-in role can open. Opens with Cmd/Ctrl+K. */
export default function NavSearch({ pages, open, onOpenChange, onPick }: {
  pages: NavSearchPage[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (href: string) => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Jump to page" description="Search the pages you can open">
      <Command>
      <CommandInput placeholder="Search pages" />
      <CommandList>
        <CommandEmpty>No page matches.</CommandEmpty>
        {pages.map(page => {
          const Icon = page.icon
          return (
            <CommandItem
              key={page.href}
              value={`${page.name} ${page.section}`}
              onSelect={() => { onOpenChange(false); onPick(page.href) }}
            >
              <Icon className="w-4 h-4" strokeWidth={2} />
              {page.name}
              <span className="ml-auto text-xs text-muted-foreground">{page.section}</span>
            </CommandItem>
          )
        })}
      </CommandList>
      </Command>
    </CommandDialog>
  )
}
