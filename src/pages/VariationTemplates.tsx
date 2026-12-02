import { useCallback, useEffect, useState } from 'react'
import { Pencil, SlidersHorizontal, Trash2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { variationService, type VariationTemplate } from '@/services/variationService'

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Values typed one per line or separated by commas. */
const parseValues = (text: string) => text.split(/[\n,]/).map(v => v.trim()).filter(Boolean)

/** Reusable sets of variation values (Size: S, M, L), used to fill a variable product's variations. */
export default function VariationTemplates() {
  const [templates, setTemplates] = useState<VariationTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<VariationTemplate | 'new' | null>(null)
  const [name, setName] = useState('')
  const [valuesText, setValuesText] = useState('')
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<VariationTemplate | null>(null)

  const load = useCallback(async () => {
    try { setTemplates(await variationService.templates()) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load templates")) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => {
    let cancelled = false
    variationService.templates()
      .then(t => { if (!cancelled) setTemplates(t) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load templates")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const openNew = () => { setName(''); setValuesText(''); setEditing('new') }
  const openEdit = (t: VariationTemplate) => { setName(t.name); setValuesText(t.values.join('\n')); setEditing(t) }

  const save = async () => {
    const values = parseValues(valuesText)
    if (!name.trim()) { toast.error('Enter a template name'); return }
    if (values.length === 0) { toast.error('Add at least one value'); return }
    setSaving(true)
    try {
      if (editing === 'new') await variationService.createTemplate(name.trim(), values)
      else if (editing) await variationService.updateTemplate(editing.id, name.trim(), values)
      toast.success('Template saved')
      setEditing(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't save the template")) }
    finally { setSaving(false) }
  }

  const remove = async () => {
    if (!toDelete) return
    try {
      await variationService.deleteTemplate(toDelete.id)
      toast.success('Template deleted')
      setToDelete(null)
      await load()
    } catch (err) { toast.error(errorMessage(err, "Couldn't delete the template")); setToDelete(null) }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <p className="text-sm text-muted-foreground">A template is a set of values, such as Size: S, M, L. Pick one on a variable product to fill its variations in one go.</p>
        <Button className="ml-auto h-9" onClick={openNew}>Add template</Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {!loading && templates.length === 0 ? (
          <EmptyState icon={SlidersHorizontal} title="No templates yet" description="Add one for sizes, colours or anything your products come in." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow><TableHead>Name</TableHead><TableHead>Values</TableHead><TableHead className="w-24" /></TableRow>
            </TableHeader>
            <TableBody>
              {templates.map(t => (
                <TableRow key={t.id}>
                  <TableCell className="text-sm font-medium">{t.name}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {t.values.map(v => <span key={v} className="rounded-md border border-border px-2 py-0.5 text-xs">{v}</span>)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Edit ${t.name}`} onClick={() => openEdit(t)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Delete ${t.name}`} onClick={() => setToDelete(t)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add template' : 'Edit template'}</DialogTitle>
            <DialogDescription>Changing a template doesn't change products already made from it.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="tpl-name" className="mb-1.5 block text-sm">Name</Label>
              <Input id="tpl-name" value={name} onChange={e => setName(e.target.value)} placeholder="Size" maxLength={50} />
            </div>
            <div>
              <Label htmlFor="tpl-values" className="mb-1.5 block text-sm">Values</Label>
              <Textarea id="tpl-values" rows={5} value={valuesText} onChange={e => setValuesText(e.target.value)} placeholder={'S\nM\nL\nXL'} />
              <p className="mt-1 text-xs text-muted-foreground">One per line, or separated by commas.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save template'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Products already made from it keep their variations.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete template</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
