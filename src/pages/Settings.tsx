import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { Upload, Trash2, Globe, Link, ExternalLink, Activity, Calendar, Pencil, LogIn, LogOut, Plus, RotateCcw, Ban, CheckCircle, XCircle, Truck, Coins, RefreshCw, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'

import { profileService, type ProfileResponse } from '@/services/profileService'
import { auditLogService, type AuditLogEntry } from '@/services/auditLogService'

export default function Settings() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [formFirstName, setFormFirstName] = useState('')
  const [formLastName, setFormLastName] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [loginAlerts, setLoginAlerts] = useState(true)

  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [logPage, setLogPage] = useState(0)
  const [logTotalPages, setLogTotalPages] = useState(0)
  const [logLoading, setLogLoading] = useState(false)
  const [logFilter, setLogFilter] = useState('')

  useEffect(() => {
    profileService.getProfile()
      .then((p) => {
        setProfile(p)
        setFormFirstName(p.firstName)
        setFormLastName(p.lastName)
        setFormPhone(p.phoneNumber || '')
        setLoginAlerts(p.loginAlertsEnabled)
      })
      .catch(() => toast.error('Failed to load profile'))
      .finally(() => setLoading(false))
  }, [])

  const initials = profile
    ? `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase()
    : '?'

  const handleSaveGeneral = async () => {
    if (!formFirstName.trim() || !formLastName.trim()) {
      toast.error('First name and last name are required')
      return
    }
    setSaving(true)
    try {
      const updated = await profileService.updateProfile({
        firstName: formFirstName.trim(),
        lastName: formLastName.trim(),
        phoneNumber: formPhone.trim() || undefined,
      })
      setProfile(updated)
      setEditMode(false)
      toast.success('Profile updated')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be under 10MB')
      return
    }

    setUploading(true)
    try {
      const result = await profileService.uploadPhoto(file)
      setProfile((prev) => prev ? { ...prev, profilePictureUrl: result.profilePictureUrl } : prev)
      toast.success('Photo uploaded')
    } catch {
      toast.error('Failed to upload photo')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeletePhoto = async () => {
    try {
      await profileService.deletePhoto()
      setProfile((prev) => prev ? { ...prev, profilePictureUrl: null, profilePictureName: null } : prev)
      toast.success('Photo removed')
    } catch {
      toast.error('Failed to delete photo')
    }
  }

  const handleToggleAlerts = async (enabled: boolean) => {
    setLoginAlerts(enabled)
    try {
      const updated = await profileService.updateSettings({ loginAlertsEnabled: enabled })
      setProfile(updated)
      toast.success(enabled ? 'Login alerts enabled' : 'Login alerts disabled')
    } catch {
      setLoginAlerts(!enabled)
      toast.error('Failed to update settings')
    }
  }

  async function fetchAuditLogs(page = 0) {
    if (!profile) return
    setLogLoading(true)
    try {
      const result = await auditLogService.list({ performedBy: profile.id, page, size: 10, action: logFilter || undefined })
      setLogs(result.content)
      setLogPage(result.page)
      setLogTotalPages(result.totalPages)
    } catch {
      // silently fail — audit logs are supplementary
    } finally {
      setLogLoading(false)
    }
  }

  useEffect(() => {
    if (profile) fetchAuditLogs()
  }, [profile, logFilter])

  function getActionMeta(action: string) {
    const upper = action.toUpperCase()
    if (['LOGIN'].includes(upper)) return { icon: LogIn, color: 'text-blue-600 bg-blue-100' }
    if (['LOGOUT'].includes(upper)) return { icon: LogOut, color: 'text-gray-600 bg-gray-100' }
    if (['CREATE', 'DRIVER_CREATE', 'AGENT_APPROVE', 'AGENT_ACTIVATE'].includes(upper)) return { icon: Plus, color: 'text-green-600 bg-green-100' }
    if (['DELETE', 'AGENT_REJECT', 'AGENT_DEACTIVATE'].includes(upper)) return { icon: XCircle, color: 'text-red-600 bg-red-100' }
    if (['UPDATE', 'DRIVER_UPDATE'].includes(upper)) return { icon: RefreshCw, color: 'text-indigo-600 bg-indigo-100' }
    if (['STATUS_CHANGE', 'DELIVERY_STATUS_CHANGE', 'DRIVER_AVAILABILITY_CHANGE'].includes(upper)) return { icon: Truck, color: 'text-amber-600 bg-amber-100' }
    if (['DELIVERY_ASSIGN'].includes(upper)) return { icon: Truck, color: 'text-purple-600 bg-purple-100' }
    if (['PASSWORD_RESET', 'PASSWORD_CHANGE', 'FORGOT_PASSWORD'].includes(upper)) return { icon: RotateCcw, color: 'text-orange-600 bg-orange-100' }
    if (['COMMISSION_APPROVE', 'COMMISSION_PROCESS', 'COMMISSION_PAY'].includes(upper)) return { icon: Coins, color: 'text-emerald-600 bg-emerald-100' }
    if (['COMMISSION_CANCEL', 'COMMISSION_REJECT'].includes(upper)) return { icon: Ban, color: 'text-rose-600 bg-rose-100' }
    return { icon: Activity, color: 'text-gray-600 bg-gray-100' }
  }

  function timeAgo(dateStr: string): string {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  if (loading) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="flex-1 overflow-y-auto min-h-0 pb-8">
          <Skeleton className="mb-6 h-8 w-48" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardContent className="space-y-4 p-6">
                <Skeleton className="mx-auto h-24 w-24 rounded-full" />
                <Skeleton className="mx-auto h-5 w-32" />
                <Skeleton className="mx-auto h-4 w-40" />
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardContent className="space-y-4 p-6">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto min-h-0 pb-8">

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-6 lg:grid-cols-3">

          <motion.div variants={staggerItem}>{/* ─── Left: Profile Card ─── */}
          <Card className="lg:col-span-1">
            <CardContent className="p-6">
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-4">
                  <Avatar className="h-24 w-24 ring-4 ring-card">
                    <AvatarImage src={profile?.profilePictureUrl || undefined} />
                    <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  {uploading && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                      <span className="text-xs text-white">Uploading...</span>
                    </div>
                  )}
                </div>

                <h3 className="text-lg font-semibold text-foreground">
                  {profile?.firstName} {profile?.lastName}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{profile?.email}</p>
                <Badge variant="secondary" className="mt-2 capitalize">
                  {profile?.role?.toLowerCase()}
                </Badge>

                {profile?.phoneNumber && (
                  <p className="mt-3 text-sm text-muted-foreground">{profile.phoneNumber}</p>
                )}

                <div className="mt-4 flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-surface hover:text-foreground"
                    title="Upload photo"
                  >
                    <Upload className="h-4 w-4" />
                  </button>
                  {profile?.profilePictureUrl && (
                    <button
                      type="button"
                      onClick={handleDeletePhoto}
                      disabled={uploading}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-destructive hover:bg-destructive/10"
                      title="Remove photo"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <hr className="my-4 w-full border-border" />

                <div className="flex items-center gap-2">
                  <button type="button" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-surface">
                    <Globe className="h-4 w-4" />
                  </button>
                  <button type="button" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-surface">
                    <Link className="h-4 w-4" />
                  </button>
                  <button type="button" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-surface">
                    <ExternalLink className="h-4 w-4" />
                  </button>
                </div>

                <hr className="my-4 w-full border-border" />

                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Joined {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : ''}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          </motion.div>

          <motion.div variants={staggerItem} className="flex flex-col gap-6 lg:col-span-2">
            <motion.div variants={staggerItem}><Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>General Information</CardTitle>
                  {!editMode && (
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-surface"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {editMode ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">First Name</p>
                        <Input
                          value={formFirstName}
                          onChange={(e) => setFormFirstName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Last Name</p>
                        <Input
                          value={formLastName}
                          onChange={(e) => setFormLastName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Email</p>
                        <Input value={profile?.email || ''} disabled />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Phone</p>
                        <Input
                          value={formPhone}
                          onChange={(e) => setFormPhone(e.target.value)}
                          placeholder="+94771234567"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="outline" onClick={() => setEditMode(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleSaveGeneral} disabled={saving}>
                        {saving ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-y-6">
                    <div>
                      <dt className="mb-1 text-xs text-muted-foreground">First Name</dt>
                      <dd className="text-sm font-medium text-foreground">{profile?.firstName}</dd>
                    </div>
                    <div>
                      <dt className="mb-1 text-xs text-muted-foreground">Last Name</dt>
                      <dd className="text-sm font-medium text-foreground">{profile?.lastName}</dd>
                    </div>
                    <div>
                      <dt className="mb-1 text-xs text-muted-foreground">Email</dt>
                      <dd className="text-sm font-medium text-foreground">{profile?.email}</dd>
                    </div>
                    <div>
                      <dt className="mb-1 text-xs text-muted-foreground">Phone</dt>
                      <dd className="text-sm font-medium text-foreground">{profile?.phoneNumber || '—'}</dd>
                    </div>
                  </dl>
                )}
              </CardContent>
            </Card>
            </motion.div>

            <motion.div variants={staggerItem}><Card>
              <CardHeader>
                <CardTitle>Security & Notifications</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between rounded-lg border border-border p-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Login Alerts</p>
                    <p className="text-sm text-muted-foreground">Receive email notifications on new logins</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={loginAlerts}
                    onClick={() => handleToggleAlerts(!loginAlerts)}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      loginAlerts ? 'bg-primary' : 'bg-input'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform',
                        loginAlerts ? 'translate-x-5' : 'translate-x-0'
                      )}
                    />
                  </button>
                </div>
              </CardContent>
            </Card>
            </motion.div>

            <motion.div variants={staggerItem}><Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Audit Trail</CardTitle>
                  <select
                    value={logFilter}
                    onChange={(e) => { setLogFilter(e.target.value); setLogPage(0) }}
                    className="h-7 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
                  >
                    <option value="">All Actions</option>
                    <option value="LOGIN">Login</option>
                    <option value="LOGOUT">Logout</option>
                    <option value="CREATE">Create</option>
                    <option value="UPDATE">Update</option>
                    <option value="DELETE">Delete</option>
                    <option value="STATUS_CHANGE">Status Change</option>
                    <option value="PASSWORD_RESET">Password Reset</option>
                    <option value="PASSWORD_CHANGE">Password Change</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {logLoading && logs.length === 0 ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Activity className="mb-3 h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">No audit trail entries found.</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {logs.map((log) => {
                      const meta = getActionMeta(log.action)
                      const Icon = meta.icon
                      return (
                        <div
                          key={log.id}
                          className="flex items-start gap-3 rounded-lg p-3 text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${meta.color}`}>
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-foreground">{log.action}</span>
                              <span className="rounded border border-border px-1 py-0.5 text-[10px] text-muted-foreground uppercase">
                                {log.entityType}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground truncate">{log.summary}</p>
                          </div>
                          <span className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(log.createdAt)}</span>
                        </div>
                      )
                    })}
                  </div>
                )}

                {logTotalPages > 1 && (
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                    <p className="text-[10px] text-muted-foreground">
                      Page {logPage + 1} of {logTotalPages}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={logPage === 0 || logLoading}
                        onClick={() => fetchAuditLogs(logPage - 1)}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={logPage >= logTotalPages - 1 || logLoading}
                        onClick={() => fetchAuditLogs(logPage + 1)}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            </motion.div>
          </motion.div>

        </motion.div>
      </div>
    </div>
  )
}
