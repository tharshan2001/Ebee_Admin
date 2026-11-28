import { useNavigate } from 'react-router-dom'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/authStore'
import type { ImportType } from '@/services/importService'
import { IMPORT_PAGES } from './importPaths'

interface Props { type: ImportType; label?: string; className?: string }

/** Opens a section's import page. Imports are admin-only, so others don't see it. */
export function ImportButton({ type, label = 'Import', className }: Props) {
  const navigate = useNavigate()
  const role = useAuthStore(s => s.user?.role)
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') return null

  return (
    <Button variant="outline" size="sm" className={className} onClick={() => navigate(IMPORT_PAGES[type].path)} data-testid="import-open">
      <Upload className="h-3.5 w-3.5" /> {label}
    </Button>
  )
}
