import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, LogOut, ChevronDown, Settings as SettingsIcon } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { profileService, type ProfileResponse } from '@/services/profileService'

const pageNames: Record<string, string> = {
  '/': 'Dashboard',
  '/agents': 'Agents',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/products': 'Products',
  '/products/categories': 'Categories',
  '/calendar': 'Calendar',
  '/delivery': 'Delivery',
  '/commissions': 'Commissions',
  '/reports': 'Reports',
  '/settings': 'Settings',
}

export default function TopNav() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const currentPage = pageNames[location.pathname] || ''
  const [profile, setProfile] = useState<ProfileResponse | null>(null)

  useEffect(() => {
    profileService.getProfile()
      .then(setProfile)
      .catch(() => {})
  }, [])

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  const initials = profile
    ? `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase()
    : user?.name?.charAt(0).toUpperCase() || 'A'
  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : user?.name || 'Admin'

  return (
    <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-border bg-background shadow-sm px-4 sm:gap-x-6 sm:px-6 lg:px-8">
      <div className="flex flex-1 items-center gap-x-4 self-stretch lg:gap-x-6">
        <h1 className="text-xl font-semibold text-foreground">{currentPage}</h1>

        <div className="ml-auto flex items-center gap-x-4 lg:gap-x-6">
          <div>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-x-3 outline-none">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={profile?.profilePictureUrl || undefined} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden lg:flex lg:items-center">
                  <span className="text-sm text-foreground">
                    {displayName}
                  </span>
                  <ChevronDown className="ml-1 h-3.5 w-3.5 text-stone" />
                </span>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-56">
                <div className="px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={profile?.profilePictureUrl || undefined} />
                      <AvatarFallback className="bg-surface text-sm text-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
                      <p className="text-xs text-steel truncate">{user?.email}</p>
                    </div>
                  </div>
                  {profile?.phoneNumber && (
                    <p className="mt-2 text-xs text-steel">
                      <span className="text-stone">Phone:</span> {profile.phoneNumber}
                    </p>
                  )}
                  <div className="mt-2">
                    <Badge variant="outline" className="text-[11px] uppercase tracking-wider capitalize">
                      {profile?.role.toLowerCase() || user?.role.toLowerCase() || 'admin'}
                    </Badge>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => navigate('/settings')}
                  className="gap-2 cursor-pointer"
                >
                  <SettingsIcon className="h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={handleLogout}
                  className="gap-2 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden lg:block lg:h-5 lg:w-px lg:bg-border" />

          <button
            type="button"
            className="-m-2.5 p-2.5 text-steel hover:text-ink"
          >
            <span className="sr-only">View notifications</span>
            <Bell className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
