import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { Tags, Landmark, Truck, Handshake, Calendar, Database, Shield, Percent, Receipt, Package, Store, Factory, LayoutDashboard, Navigation, LogOut, ClipboardList } from 'lucide-react'
import { CreditCardIcon, WalletIcon, UserCogIcon, ShoppingCartIcon, MailIcon, RocketIcon, BoxesIcon, UsersIcon, UserCheckIcon, MapPinIcon, ShieldCheckIcon } from '@animateicons/react/lucide'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/animate-ui/components/animate/tooltip'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { profileService, type ProfileResponse } from '@/services/profileService'
import type { Role } from '../../types'

interface NavItem {
  name: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  children?: { name: string; href: string; icon: React.ComponentType<{ className?: string }> }[]
  roles?: Role[]
}

interface Section {
  name: string
  icon: React.ComponentType<{ className?: string }>
  items: NavItem[]
  roles?: Role[]
}

function useFilteredSections() {
  const { user } = useAuth()
  const role = user?.role

  const allSections: Section[] = [
    {
      name: 'Main',
      icon: LayoutDashboard,
      items: [
        { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      ],
    },
    {
      name: 'Orders',
      icon: ShoppingCartIcon,
      items: [
        { name: 'Orders', href: '/orders', icon: ShoppingCartIcon },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Delivery',
      icon: Truck,
      items: [
        { name: 'Delivery', href: '/delivery', icon: Truck },
        { name: 'Live Tracking', href: '/tracking', icon: MapPinIcon, roles: ['SUPER_ADMIN', 'ADMIN'] },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Products',
      icon: BoxesIcon,
      items: [
        {
          name: 'Products',
          icon: Package,
          children: [
            { name: 'All Products', href: '/products', icon: Package },
            { name: 'Categories', href: '/categories', icon: Tags },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Accounts',
      icon: UsersIcon,
      items: [
        { name: 'Customers', href: '/customers', icon: Handshake },
        { name: 'Suppliers', href: '/suppliers', icon: Store },
        { name: 'Agents', href: '/agents', icon: UserCheckIcon },
        { name: 'Drivers', href: '/drivers', icon: Navigation },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Purchasing',
      icon: Factory,
      items: [
        { name: 'Purchase Orders', href: '/purchase-orders', icon: ClipboardList },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Finance',
      icon: Landmark,
      items: [
        { name: 'Commissions', href: '/commissions', icon: CreditCardIcon },
        { name: 'Expenses', href: '/expenses', icon: Receipt },
        { name: 'Customer Dues', href: '/customer-dues', icon: WalletIcon, roles: ['SUPER_ADMIN', 'ADMIN'] },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Tools',
      icon: RocketIcon,
      items: [
        { name: 'Calendar', href: '/calendar', icon: Calendar },
        { name: 'Messaging', href: '/messaging', icon: MailIcon },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Admin',
      icon: Shield,
      items: [
        { name: 'DB Backup', href: '/database-backup', icon: Database },
        { name: 'Admin Mgmt', href: '/admin/users', icon: UserCogIcon, roles: ['SUPER_ADMIN'] },
        { name: 'IP Whitelist', href: '/admin/ip-whitelist', icon: ShieldCheckIcon, roles: ['SUPER_ADMIN'] },
        { name: 'Commission Config', href: '/admin/commission-config', icon: Percent, roles: ['SUPER_ADMIN'] },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
  ]

  if (!role) return []

  return allSections
    .filter(section => {
      if (!section.roles) return true
      return section.roles.includes(role)
    })
    .map(section => ({
      ...section,
      items: section.items.filter(item => {
        if (!item.roles) return true
        return item.roles.includes(role)
      }),
    }))
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const sections = useFilteredSections()
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [selectedSection, setSelectedSection] = useState<string | null>('Main')

  useEffect(() => {
    profileService.getProfile()
      .then(setProfile)
      .catch(() => {})
  }, [])

  const initials = profile
    ? `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase()
    : user?.name?.charAt(0).toUpperCase() || 'A'

  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : user?.name || 'Admin'

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  const sectionIcons = sections.map(section => ({
    name: section.name,
    icon: section.icon,
  }))

  const flattenedItems = (item: NavItem): { name: string; href: string; icon: React.ComponentType<{ className?: string }> }[] =>
    item.children ? item.children : [{ name: item.name, href: item.href ?? '', icon: item.icon }]

  const flattenedSections = sections.map(section => ({
    ...section,
    items: section.items.flatMap(item => flattenedItems(item)),
  }))

  const activeSection = sections.find(s =>
    s.items.some(item => {
      if (item.href) {
        if (item.href === '/') return location.pathname === '/'
        return location.pathname.startsWith(item.href)
      }
      if (item.children) {
        return item.children.some(child => location.pathname.startsWith(child.href))
      }
      return false
    })
  )?.name || null

  useEffect(() => {
    if (activeSection) {
      setSelectedSection(activeSection) // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [activeSection])

  useEffect(() => {
    setSelectedSection(null) // eslint-disable-line react-hooks/set-state-in-effect
  }, [location.pathname])

  const staggerContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.04, delayChildren: 0.1 } },
  }

  const staggerItem = {
    hidden: { opacity: 0, x: -12 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.2, ease: 'easeOut' as const } },
    exit: { opacity: 0, x: -12, transition: { duration: 0.12 } },
  }

  return (
    <aside className={cn('fixed inset-y-0 left-0 z-50 transition-all duration-[400ms] ebee-sidebar', selectedSection ? 'w-[300px]' : 'w-[80px]')}>
      <div className="relative h-full bg-sidebar border-r border-brand-green/20 rounded-tr-lg ebee-sidebar__container">
        <div className="absolute right-0 top-0 bottom-0 w-[3px] bg-gradient-to-b from-transparent via-black/15 to-transparent backdrop-blur-[2px] pointer-events-none z-20" />
        {/* Left column - icon bar always visible */}
        <div className="absolute left-0 top-0 bottom-0 w-[80px] z-10 flex flex-col items-center bg-sidebar ebee-sidebar__icons">
          <picture>
            <source srcSet="/logo.webp" type="image/webp" />
            <img src="/logo.png" alt="Ebee" width="36" height="30" className="w-9 my-5 ebee-sidebar__logo" />
          </picture>

          <TooltipProvider>
          {sectionIcons.map((section) => (
            <Tooltip key={section.name} side="right" sideOffset={8}>
              <TooltipTrigger
                onClick={() => {
                  const entry = flattenedSections.find(s => s.name === section.name)
                  if (!entry) return
                  if (entry.items.length === 1 && entry.items[0].href) {
                    window.location.href = entry.items[0].href
                    setSelectedSection(null)
                  } else {
                    setSelectedSection(prev => prev === section.name ? null : section.name)
                  }
                }}
                className={cn(
                  'w-11 h-11 grid place-items-center rounded-lg transition-colors mb-0.5 ebee-sidebar__icon-btn',
                  activeSection === section.name
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground ebee-sidebar__icon-btn--active'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                )}
              >
                <motion.span
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                  className="inline-flex"
                >
                  <section.icon className="h-5 w-5" />
                </motion.span>
              </TooltipTrigger>
              <TooltipContent>
                {section.name}
              </TooltipContent>
            </Tooltip>
          ))}
          </TooltipProvider>

          <div className="mt-auto mb-5 flex flex-col items-center gap-1 ebee-sidebar__footer">
            <motion.button
              onClick={handleLogout}
              aria-label="Logout"
              whileHover={{ scale: 1.1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              className="w-11 h-11 grid place-items-center rounded-lg transition-colors text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ebee-sidebar__logout-btn"
            >
              <LogOut className="h-5 w-5" />
            </motion.button>
          </div>
        </div>

        {/* Right column - opens on section click */}
        <div className="absolute left-[76px] top-0 bottom-0 right-0 overflow-hidden transition-all duration-[400ms] ebee-sidebar__panel">
          <div className={cn(
              'absolute inset-1.5 left-0.5 rounded-xl bg-sidebar-accent flex flex-col overflow-y-auto transition-all duration-300 ebee-sidebar__panel-inner',
              selectedSection ? 'opacity-100 translate-x-0 delay-100' : 'opacity-0 translate-x-[-8px] pointer-events-none',
            )}>
            {/* Header with user profile */}
            <div className="flex items-center justify-between px-4 pt-6 pb-4 shrink-0 ebee-sidebar__profile">
              <div className="min-w-0 flex-1 mr-2">
                <h2 className="text-sm font-semibold text-foreground truncate ebee-sidebar__user-name">{displayName}</h2>
                <p className="text-xs text-muted-foreground truncate mt-0.5 ebee-sidebar__user-email">{user?.email}</p>
              </div>
              <Avatar className="h-9 w-9 shrink-0 ebee-sidebar__avatar">
                <AvatarImage src={profile?.profilePictureUrl || undefined} />
                <AvatarFallback className="bg-sidebar text-xs text-sidebar-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="border-t border-sidebar-border/50 mx-4 mb-4 ebee-sidebar__divider" />

            {/* Navigation */}
            <nav className="flex-1 px-2.5 pb-4 overflow-y-auto ebee-sidebar__nav">
              <AnimatePresence mode="wait">
                {selectedSection ? (() => {
                  const section = flattenedSections.find(s => s.name === selectedSection)
                  if (!section) return null
                  return (
                    <motion.div
                      key={selectedSection}
                      variants={staggerContainer}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                    >
                      <motion.p variants={staggerItem} className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 ebee-sidebar__section-label">
                        {section.name}
                      </motion.p>
                      {section.items.map((item: NavItem) => (
                        <motion.div key={item.name} variants={staggerItem}>
                          <NavLink
                            to={item.href!}
                            end={item.href === '/'}
                            onClick={() => setSelectedSection(null)}
                            className={({ isActive }) =>
                              cn(
                                'flex items-center gap-2.5 h-8 px-3 text-sm rounded-lg transition-colors ebee-sidebar__item',
                                isActive
                                  ? 'bg-sidebar text-sidebar-foreground font-medium'
                                  : 'text-muted-foreground hover:bg-sidebar hover:text-sidebar-foreground',
                              )
                            }
                          >
                            {item.icon && <item.icon className="h-[18px] w-[18px] shrink-0" />}
                            {item.name}
                          </NavLink>
                        </motion.div>
          ))}
                    </motion.div>
                  )
                })() : (
                  <motion.p
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="px-3 text-xs text-muted-foreground/40"
                  >
                    Select a section
                  </motion.p>
                )}
              </AnimatePresence>
            </nav>
          </div>
        </div>
      </div>
    </aside>
  )
}
