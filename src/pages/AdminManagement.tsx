import { useState, useEffect, useCallback } from 'react'
import { toast } from '@/lib/toast'
import { Badge } from '@/components/ui/badge'
import { Shield, ShieldOff, Pencil } from 'lucide-react'
import { PlusIcon, SearchIcon, UserCogIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { SkeletonTable } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { userService } from '../services'
import type { UserResponse } from '../types'
import { statusLabel } from '@/lib/status'

export default function AdminManagement() {
  const [admins, setAdmins] = useState<UserResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [createForm, setCreateForm] = useState({ firstName: '', lastName: '', email: '', password: '' })
  const [creating, setCreating] = useState(false)

  const [editingAdmin, setEditingAdmin] = useState<UserResponse | null>(null)
  const [editForm, setEditForm] = useState({ firstName: '', lastName: '', email: '', password: '' })

  const [deactivatingAdmin, setDeactivatingAdmin] = useState<UserResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)

  const fetchAdmins = useCallback(async () => {
    try {
      setLoading(true)
      const res = await userService.getUsersByRole('ADMIN')
      setAdmins(res)
    } catch {
      toast.error("Couldn't load admin users")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAdmins() // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchAdmins])

  const filtered = search
    ? admins.filter(a =>
        `${a.name} ${a.email}`.toLowerCase().includes(search.toLowerCase())
      )
    : admins

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      await userService.createUser({ ...createForm, role: 'ADMIN' })
      toast.success('Admin created')
      setShowCreateDialog(false)
      setCreateForm({ firstName: '', lastName: '', email: '', password: '' })
      fetchAdmins()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't create admin")
    } finally {
      setCreating(false)
    }
  }

  const openEditDialog = (admin: UserResponse) => {
    const names = admin.name.split(' ')
    setEditingAdmin(admin)
    setEditForm({
      firstName: names[0] || '',
      lastName: names.slice(1).join(' ') || '',
      email: admin.email,
      password: '',
    })
  }

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAdmin) return
    setCreating(true)
    try {
      const payload: Record<string, string> = {
        firstName: editForm.firstName,
        lastName: editForm.lastName,
        email: editForm.email,
      }
      if (editForm.password) payload.password = editForm.password
      await userService.updateUser(editingAdmin.id, payload)
      toast.success('Admin updated')
      setEditingAdmin(null)
      fetchAdmins()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update admin")
    } finally {
      setCreating(false)
    }
  }

  const handleDeactivate = async () => {
    if (!deactivatingAdmin) return
    setDeactivating(true)
    try {
      if (deactivatingAdmin.status === 'active') {
        await userService.deleteUser(deactivatingAdmin.id)
        toast.success('Admin deactivated')
      } else {
        await userService.activateUser(deactivatingAdmin.id)
        toast.success('Admin activated')
      }
      setDeactivatingAdmin(null)
      fetchAdmins()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update admin status")
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xs">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Search admins"
            placeholder="Search admins..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
          <PlusIcon className="h-4 w-4" />
          Create Admin
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <SkeletonTable rows={5} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={UserCogIcon}
              title="No admin users found"
              description={search ? 'Try a different search term' : 'Create your first admin user'}
              action={
                !search ? (
                  <Button onClick={() => setShowCreateDialog(true)}>Create Admin</Button>
                ) : undefined
              }
            />
          ) : (
            <DataTable
            rows={filtered.map((admin) => {
          const initials = admin.name
                    .split(' ')
                    .map(n => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)
          return { admin, initials }
        })}
            getRowKey={({ admin }) => admin.id}
            columns={[
              { id: 'name', header: 'Name',
                cell: ({ admin, initials }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-sm">{admin.name}</span>
                    </div>
                  </>
                ) },
              { id: 'email', header: 'Email', className: 'text-sm text-muted-foreground',
                cell: ({ admin }) => (
                  <>
                    {admin.email}
                  </>
                ) },
              { id: 'role', header: 'Role',
                cell: ({ admin }) => (
                  <>
                    <Badge variant="outline" className="text-xs uppercase tracking-wider">
                      {admin.role.replace('_', ' ')}
                    </Badge>
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: ({ admin }) => (
                  <>
                    <Badge
                      variant={admin.status === 'active' ? 'default' : 'secondary'}
                      className="text-xs uppercase tracking-wider"
                    >
                      {statusLabel(admin.status)}
                    </Badge>
                  </>
                ) },
              { id: 'actions', header: 'Actions', align: 'right',
                cell: ({ admin }) => (
                  <>
                    <div className="flex items-center justify-end gap-1">
                      <Button aria-label="Edit"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEditDialog(admin)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        aria-label={admin.status === 'active' ? `Deactivate ${admin.email}` : `Activate ${admin.email}`}
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeactivatingAdmin(admin)}
                      >
                        {admin.status === 'active' ? (
                          <ShieldOff className="h-4 w-4 text-destructive" />
                        ) : (
                          <Shield className="h-4 w-4 text-green-700" />
                        )}
                      </Button>
                    </div>
                  </>
                ) },
            ]}
          />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={(open) => { if (!open) { setShowCreateDialog(false); setCreateForm({ firstName: '', lastName: '', email: '', password: '' }) } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Admin User</DialogTitle>
            <DialogDescription>Fill in the details to create a new admin</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="firstName" className="text-xs text-muted-foreground mb-1.5 block">First Name *</Label>
                <Input id="firstName" value={createForm.firstName} onChange={(e) => setCreateForm(p => ({ ...p, firstName: e.target.value }))} required placeholder="John" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-xs text-muted-foreground mb-1.5 block">Last Name *</Label>
                <Input id="lastName" value={createForm.lastName} onChange={(e) => setCreateForm(p => ({ ...p, lastName: e.target.value }))} required placeholder="Doe" className="h-8 text-sm" />
              </div>
            </div>
            <div>
              <Label htmlFor="email" className="text-xs text-muted-foreground mb-1.5 block">Email *</Label>
              <Input id="email" type="email" value={createForm.email} onChange={(e) => setCreateForm(p => ({ ...p, email: e.target.value }))} required placeholder="admin@example.com" className="h-8 text-sm" />
            </div>
            <div>
              <Label htmlFor="password" className="text-xs text-muted-foreground mb-1.5 block">Password *</Label>
              <Input id="password" type="password" value={createForm.password} onChange={(e) => setCreateForm(p => ({ ...p, password: e.target.value }))} required aria-describedby="password-rules" className="h-8 text-sm" />
              <p id="password-rules" className="mt-1.5 text-xs text-muted-foreground">At least 8 characters, with a capital, a small letter, a digit and a symbol</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setShowCreateDialog(false)} disabled={creating}>Cancel</Button>
              <Button type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create Admin'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingAdmin} onOpenChange={(open) => { if (!open) setEditingAdmin(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Admin</DialogTitle>
            <DialogDescription>Update admin details</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="edit-firstName" className="text-xs text-muted-foreground mb-1.5 block">First Name *</Label>
                <Input id="edit-firstName" value={editForm.firstName} onChange={(e) => setEditForm(p => ({ ...p, firstName: e.target.value }))} required className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="edit-lastName" className="text-xs text-muted-foreground mb-1.5 block">Last Name *</Label>
                <Input id="edit-lastName" value={editForm.lastName} onChange={(e) => setEditForm(p => ({ ...p, lastName: e.target.value }))} required className="h-8 text-sm" />
              </div>
            </div>
            <div>
              <Label htmlFor="edit-email" className="text-xs text-muted-foreground mb-1.5 block">Email *</Label>
              <Input id="edit-email" type="email" value={editForm.email} onChange={(e) => setEditForm(p => ({ ...p, email: e.target.value }))} required className="h-8 text-sm" />
            </div>
            <div>
              <Label htmlFor="edit-password" className="text-xs text-muted-foreground mb-1.5 block">New Password</Label>
              <Input id="edit-password" type="password" value={editForm.password} onChange={(e) => setEditForm(p => ({ ...p, password: e.target.value }))} placeholder="Leave blank to keep current" aria-describedby="edit-password-rules" className="h-8 text-sm" />
              <p id="edit-password-rules" className="mt-1.5 text-xs text-muted-foreground">At least 8 characters, with a capital, a small letter, a digit and a symbol</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditingAdmin(null)} disabled={creating}>Cancel</Button>
              <Button type="submit" disabled={creating}>{creating ? 'Saving…' : 'Save Changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Deactivate/Activate Confirmation */}
      <AlertDialog open={!!deactivatingAdmin} onOpenChange={(open) => { if (!open) setDeactivatingAdmin(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deactivatingAdmin?.status === 'active' ? 'Deactivate' : 'Activate'} Admin
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deactivatingAdmin?.status === 'active' ? 'Deactivate' : 'Activate'} <strong>{deactivatingAdmin?.name}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deactivating}
              onClick={handleDeactivate}
              className={deactivatingAdmin?.status === 'active' ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {deactivating ? 'Processing…' : deactivatingAdmin?.status === 'active' ? 'Deactivate' : 'Activate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
