import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuthStore } from '@/stores/authStore'
import type { ImportType } from '@/services/importService'
import { ImportPanel } from './ImportPanel'

interface Props {
  /** What this page can import; with more than one the dialog asks which. */
  types: ImportType[]
  title: string
  /** Called after rows were written, so the page can reload its list. */
  onImported: () => void
  className?: string
}

/** "Import" button and dialog for a section page. Imports are admin-only, so others don't see it. */
export function ImportButton({ types, title, onImported, className }: Props) {
  const role = useAuthStore(s => s.user?.role)
  const [open, setOpen] = useState(false)
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') return null

  return (
    <>
      <Button variant="outline" size="sm" className={className} onClick={() => setOpen(true)} data-testid="import-open">
        <Upload className="h-3.5 w-3.5" /> Import
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Check the file first; nothing is written until you import, and any error stops the whole file.</DialogDescription>
          </DialogHeader>
          <ImportPanel types={types} onImported={onImported} />
        </DialogContent>
      </Dialog>
    </>
  )
}
