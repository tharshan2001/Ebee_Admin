import { useState, useEffect, useCallback } from 'react'
import { toast } from '@/lib/toast'
import { Monitor, ShieldOff } from 'lucide-react'
import { PlusIcon, SearchIcon, Trash2Icon, ShieldCheckIcon, GlobeIcon, TerminalIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { SkeletonTable } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogTitle, DialogFooter, DialogHeader, DialogDescription } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import { ipWhitelistService, type IpWhitelistEntry, type IpWhitelistConfig } from '../services/ipWhitelistService'
import { userService } from '../services'
import type { UserResponse } from '../types'

export default function IpWhitelist() {
  const [entries, setEntries] = useState<IpWhitelistEntry[]>([])
  const [config, setConfig] = useState<IpWhitelistConfig | null>(null)
  const [whitelistEnabled, setWhitelistEnabled] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [admins, setAdmins] = useState<UserResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [showAddDialog, setShowAddDialog] = useState(false)
  const [addForm, setAddForm] = useState({ userId: '', ipAddress: '' })
  const [adding, setAdding] = useState(false)

  const [removingEntry, setRemovingEntry] = useState<IpWhitelistEntry | null>(null)
  const [removing, setRemoving] = useState(false)

  const fetchEntries = useCallback(async () => {
    try {
      const [entriesRes, configRes, statusRes] = await Promise.all([
        ipWhitelistService.getAll(),
        ipWhitelistService.getConfig().catch(() => null),
        ipWhitelistService.getStatus().catch(() => null),
      ])
      setEntries(entriesRes)
      setConfig(configRes)
      if (statusRes) setWhitelistEnabled(statusRes.enabled)
    } catch {
      toast.error('Could not load IP whitelist entries.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true)
        fetchEntries()
      }
    })
    const loadAdmins = async () => {
      try {
        const res = await userService.getUsersByRole('ADMIN')
        if (!cancelled) setAdmins(res)
      } catch {
        // non-critical
      }
    }
    loadAdmins()
    return () => { cancelled = true }
  }, [fetchEntries])

  const filtered = search
    ? entries.filter(e =>
        `${e.userEmail} ${e.ipAddress}`.toLowerCase().includes(search.toLowerCase())
      )
    : entries

  const handleToggle = async () => {
    setToggling(true)
    try {
      if (whitelistEnabled) {
        await ipWhitelistService.disable()
        setWhitelistEnabled(false)
        toast.success('IP whitelist disabled — all IPs allowed')
      } else {
        await ipWhitelistService.enable()
        setWhitelistEnabled(true)
        toast.success('IP whitelist enabled')
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not toggle whitelist.')
    } finally {
      setToggling(false)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addForm.userId || !addForm.ipAddress) return
    setAdding(true)
    try {
      await ipWhitelistService.add({ userId: addForm.userId, ipAddress: addForm.ipAddress })
      toast.success('IP whitelist entry added')
      setShowAddDialog(false)
      setAddForm({ userId: '', ipAddress: '' })
      fetchEntries()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not add IP entry.')
    } finally {
      setAdding(false)
    }
  }

  const handleRemove = async () => {
    if (!removingEntry) return
    setRemoving(true)
    try {
      await ipWhitelistService.remove(removingEntry.id)
      toast.success('IP whitelist entry removed')
      setRemovingEntry(null)
      fetchEntries()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not remove IP entry.')
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Super Admin Config Card */}
      {config && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <ShieldCheckIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Super Admin IP Whitelist</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {config.configured
                    ? `Access restricted to: ${config.superAdminIps.join(', ')}`
                    : 'Not configured — access allowed from any IP'}
                </p>
                {config.configured && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {config.superAdminIps.map(ip => (
                      <Badge key={ip} variant="outline" className="text-xs font-mono">
                        <GlobeIcon className="h-3 w-3 mr-1" />
                        {ip}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider shrink-0">Env Config</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Global Toggle */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className={cn('h-5 w-5 shrink-0', whitelistEnabled ? 'text-primary' : 'text-muted-foreground')} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">IP Whitelist Enforcement</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {whitelistEnabled
                  ? 'Admins are restricted to whitelisted IPs'
                  : 'Disabled — all IPs are allowed'}
              </p>
            </div>
            <Button
              variant={whitelistEnabled ? 'destructive' : 'default'}
              size="sm"
              className="h-8 text-xs gap-1.5 shrink-0"
              disabled={toggling}
              onClick={handleToggle}
            >
              {toggling ? 'Updating…' : whitelistEnabled ? 'Disable' : 'Enable'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Copy IP commands */}
      <Card className="bg-muted/30">
        <CardContent className="p-3">
          <div className="flex items-center gap-3">
            <TerminalIcon className="h-4 w-4 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground flex-1">
              Click a button to copy a command for finding your device{'’'}s IP address
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1.5"
              onClick={() => {
                navigator.clipboard.writeText("ipconfig getifaddr en0 | pbcopy")
                toast.success('macOS command copied')
              }}
            >
              <Monitor className="h-3.5 w-3.5" />
              macOS
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1.5"
              onClick={() => {
                navigator.clipboard.writeText('(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Ethernet*","Wi-Fi*" | Where-Object {$_.IPAddress -like "192.*" -or $_.IPAddress -like "10.*" -or $_.IPAddress -like "172.*"}).IPAddress | Set-Clipboard')
                toast.success('Windows command copied')
              }}
            >
              <TerminalIcon className="h-3.5 w-3.5" />
              Windows
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xs">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by email or IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <Button onClick={() => setShowAddDialog(true)} className="gap-2">
          <PlusIcon className="h-4 w-4" />
          Add IP
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <SkeletonTable rows={5} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={ShieldCheckIcon}
              title="No IP whitelist entries"
              description={search ? 'Try a different search term' : 'Add an IP address to whitelist an admin'}
              action={
                !search ? (
                  <Button onClick={() => setShowAddDialog(true)}>Add IP</Button>
                ) : undefined
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Added By</TableHead>
                  <TableHead>Added At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-sm font-medium">{entry.userEmail}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-mono">
                        <GlobeIcon className="h-3 w-3 mr-1" />
                        {entry.ipAddress}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{entry.createdByEmail || '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setRemovingEntry(entry)}
                      >
                        <Trash2Icon className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add IP Dialog */}
      <Dialog open={showAddDialog} onOpenChange={(open) => { if (!open) { setShowAddDialog(false); setAddForm({ userId: '', ipAddress: '' }) } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add IP to Whitelist</DialogTitle>
            <DialogDescription>Allow access for an admin from a specific IP address</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <Label htmlFor="userId" className="text-xs text-muted-foreground mb-1.5 block">Admin *</Label>
              <select
                id="userId"
                value={addForm.userId}
                onChange={(e) => setAddForm(p => ({ ...p, userId: e.target.value }))}
                required
                className="flex h-8 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Select an admin...</option>
                {admins.map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.email})</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="ipAddress" className="text-xs text-muted-foreground mb-1.5 block">IP Address *</Label>
              <Input
                id="ipAddress"
                value={addForm.ipAddress}
                onChange={(e) => setAddForm(p => ({ ...p, ipAddress: e.target.value }))}
                required
                placeholder="e.g. 192.168.1.100"
                className="h-8 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setShowAddDialog(false)} disabled={adding}>Cancel</Button>
              <Button type="submit" disabled={adding}>{adding ? 'Adding…' : 'Add IP'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation */}
      <AlertDialog open={!!removingEntry} onOpenChange={(open) => { if (!open) setRemovingEntry(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove IP from Whitelist</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{removingEntry?.ipAddress}</strong> from <strong>{removingEntry?.userEmail}</strong>{'’'}s whitelist?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removing}
              onClick={handleRemove}
              className="bg-destructive hover:bg-destructive/90"
            >
              {removing ? 'Removing…' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
