import { useEffect } from 'react'
import BeeMascot from './BeeMascot'
import './buzz-button.css'

/** Mr. Buzz's round button in the bottom-right corner. Its name shows on hover and keyboard focus. */
export default function BuzzButton({ shortcut, onClick }: { shortcut: string; onClick: () => void }) {
  // Lets the page and its pop-up messages make room for the button, only while there is one.
  useEffect(() => {
    document.body.dataset.buzzButton = ''
    return () => { delete document.body.dataset.buzzButton }
  }, [])

  return (
    <button type="button" onClick={onClick} aria-label="Ask Mr. Buzz" aria-keyshortcuts="Meta+J Control+J"
      className="group fixed bottom-4 right-4 z-40 grid h-14 w-14 place-items-center rounded-full border-2 border-brand-green bg-card shadow-md transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none print:hidden">
      <BeeMascot head className="h-10" />
      <span aria-hidden="true" className="pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        Ask Mr. Buzz <kbd className="ml-1 font-sans text-muted-foreground">{shortcut}</kbd>
      </span>
    </button>
  )
}
