import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { LogOut, ChevronDown, Settings as SettingsIcon } from 'lucide-react'
import NotificationBell from './NotificationBell'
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
  '/expenses': 'Expenses',
  '/delivery': 'Delivery',
  '/drivers': 'Drivers',
  '/commissions': 'Commissions',
  '/reports': 'Reports',
  '/messaging': 'Messaging',
  '/settings': 'Settings',
}

const pageSubtitles: Record<string, string> = {
  '/': 'Overview of your business',
  '/agents': 'Manage your sales agents',
  '/customers': 'View and manage customers',
  '/orders': 'Track customer orders and status',
  '/products': 'Manage your product catalog',
  '/products/categories': 'Organize products by categories',
  '/calendar': 'Schedule events and reminders',
  '/expenses': 'Manage expense submissions and approvals',
  '/delivery': 'Assign and track deliveries',
  '/drivers': 'Manage driver profiles and availability',
  '/commissions': 'Track agent commissions and payouts',
  '/reports': 'Business analytics and reports',
  '/messaging': 'Send broadcasts to agents and customers',
  '/settings': 'Account and system settings',
}

export default function TopNav() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const currentPage = pageNames[location.pathname] || ''
  const currentSubtitle = pageSubtitles[location.pathname] || ''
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
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <h1 className="text-xl font-semibold text-foreground leading-tight">{currentPage}</h1>
          {currentSubtitle && (
            <p className="text-xs text-muted-foreground leading-tight mt-0.5">{currentSubtitle}</p>
          )}
        </motion.div>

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
                  <ChevronDown className="ml-1 h-3.5 w-3.5 text-muted-foreground" />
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
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                  </div>
                  {profile?.phoneNumber && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      <span className="text-muted-foreground">Phone:</span> {profile.phoneNumber}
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

          <NotificationBell />
        </div>
      </div>
    </div>
  )
}
