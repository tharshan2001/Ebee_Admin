import { useState, useEffect, useRef } from 'react'
import { toast } from '@/lib/toast'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { Upload, Trash2, Globe, Link, ExternalLink, Calendar, Pencil, Activity } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'

import { profileService, type ProfileResponse } from '@/services/profileService'
import AuditTrailDialog from '@/components/audit/AuditTrailDialog'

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

  const [showAuditDialog, setShowAuditDialog] = useState(false)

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
    if (formPhone.trim() && !/^0\d{9}$/.test(formPhone.trim())) {
      toast.error('Phone number must be 10 digits starting with 0')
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

  if (loading) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="flex-1 overflow-y-auto min-h-0 pb-8">
          <Skeleton className="mb-6 h-8 w-48" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardContent className="space-y-4 p-4">
                <Skeleton className="mx-auto h-24 w-24 rounded-full" />
                <Skeleton className="mx-auto h-5 w-32" />
                <Skeleton className="mx-auto h-4 w-40" />
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardContent className="space-y-4 p-4">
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
            <CardContent className="p-4">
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
                          placeholder="0712345678"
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

            <motion.div variants={staggerItem}>
              <Card>
                <CardHeader>
                  <CardTitle>Audit Trail</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm text-muted-foreground">View all actions performed by your account across the system.</p>
                  <Button variant="outline" size="sm" onClick={() => setShowAuditDialog(true)}>
                    <Activity className="mr-2 h-4 w-4" />
                    View Audit Trail
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

        </motion.div>
      </div>

      {profile && (
        <AuditTrailDialog isOpen={showAuditDialog} onClose={() => setShowAuditDialog(false)} profileId={profile.id} />
      )}
    </div>
  )
}
