import { useState, useEffect, useMemo, useRef, type MouseEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { useGuardedNavigate } from '@/lib/leaveGuard'
import { motion, AnimatePresence } from 'motion/react'
import { Activity, BadgeCheck, SlidersHorizontal, Tags, Landmark, Truck, Handshake, Calendar, Database, Shield, Percent, Receipt, Package, Inbox, MailOpen, Send, Megaphone, Bot, Store, Factory, LayoutDashboard, Navigation, LogOut, ClipboardList, Layers, Settings, PanelLeftClose, PanelLeftOpen, CreditCard, Wallet, UserCog, ShoppingCart, Mail, Rocket, Boxes, Users, UserCheck, MapPin, ShieldCheck, Scale, Clock, Route, BookOpen, Globe } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { profileService, type ProfileResponse } from '@/services/profileService'
import type { Role } from '../../types'

interface NavItem {
  name: string
  href?: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  children?: { name: string; href: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; roles?: Role[] }[]
  roles?: Role[]
}

interface Section {
  name: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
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
      icon: ShoppingCart,
      items: [
        { name: 'Orders', href: '/orders', icon: ShoppingCart },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Delivery',
      icon: Truck,
      items: [
        {
          name: 'Delivery',
          icon: Truck,
          children: [
            { name: 'Delivery', href: '/delivery', icon: Truck },
            { name: 'Trips', href: '/trips', icon: Route, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Live Tracking', href: '/tracking', icon: MapPin, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'DRIVER'],
    },
    {
      name: 'Products',
      icon: Boxes,
      items: [
        {
          name: 'Catalog',
          icon: Package,
          children: [
            { name: 'All Products', href: '/products', icon: Package },
            { name: 'Categories', href: '/categories', icon: Tags, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Brands', href: '/brands', icon: BadgeCheck, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Combos', href: '/combos', icon: Layers, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Units', href: '/units', icon: Scale, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Variation templates', href: '/variation-templates', icon: SlidersHorizontal, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Pricing', href: '/pricing', icon: Tags, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Online shop', href: '/online-shop', icon: Globe, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
        {
          name: 'Stock',
          icon: Boxes,
          children: [
            { name: 'Stock on Hand', href: '/stock', icon: Boxes, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Expiry', href: '/stock-control', icon: Clock, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Locations', href: '/locations', icon: MapPin, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Stock Transfers', href: '/stock-transfers', icon: Truck, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Stock Adjustments', href: '/stock-adjustments', icon: ClipboardList, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
        {
          name: 'Production',
          icon: Factory,
          children: [
            { name: 'Production Runs', href: '/production', icon: Factory, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Recipes', href: '/production/recipes', icon: BookOpen, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
        {
          name: 'Purchasing',
          icon: ClipboardList,
          children: [
            { name: 'Purchase orders', href: '/purchase-orders', icon: ClipboardList, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Accounts',
      icon: Users,
      items: [
        {
          name: 'Accounts',
          icon: Users,
          children: [
            { name: 'Customers', href: '/customers', icon: Handshake },
            { name: 'Suppliers', href: '/suppliers', icon: Store, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Agents', href: '/agents', icon: UserCheck, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Drivers', href: '/drivers', icon: Navigation, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      // One finance area: what needs attention, money coming in, money going out, and the books.
      name: 'Finance',
      icon: Landmark,
      items: [
        { name: 'Overview', href: '/finance', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'ADMIN'] },
        {
          name: 'Money in',
          icon: Wallet,
          children: [
            { name: 'Customer Balances', href: '/customer-money', icon: Wallet, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
        {
          name: 'Money out',
          icon: Receipt,
          children: [
            { name: 'Supplier Dues', href: '/supplier-dues', icon: Store, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Expenses', href: '/expenses', icon: Receipt },
            { name: 'Commissions', href: '/commissions', icon: CreditCard },
          ],
        },
        {
          name: 'Books',
          icon: BookOpen,
          children: [
            { name: 'Bank & Cash', href: '/finance/accounts', icon: Landmark, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Ledgers', href: '/accounting/ledgers', icon: BookOpen, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Statements', href: '/finance/statements', icon: Scale, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'VAT', href: '/finance/vat', icon: Percent, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Periods', href: '/accounting', icon: Calendar, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Balance Check', href: '/accounting/checks', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Tools',
      icon: Rocket,
      items: [
        {
          name: 'Tools',
          icon: Rocket,
          children: [
            { name: 'Calendar', href: '/calendar', icon: Calendar, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Inbox',
      icon: Inbox,
      items: [
        {
          name: 'Inbox',
          icon: Inbox,
          children: [
            { name: 'All', href: '/inbox', icon: Mail },
            { name: 'Unread', href: '/inbox/unread', icon: MailOpen },
          ],
        },
        {
          name: 'Outbox',
          icon: Send,
          children: [
            { name: 'Sent mail', href: '/outbox', icon: Send },
            { name: 'System mail', href: '/outbox/system', icon: Bot },
          ],
        },
        {
          name: 'Broadcasts',
          icon: Megaphone,
          children: [
            { name: 'Messages', href: '/messaging', icon: Megaphone },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN'],
    },
    {
      name: 'Admin',
      icon: Shield,
      items: [
        {
          name: 'Admin',
          icon: Shield,
          children: [
            { name: 'Activity', href: '/activity', icon: Activity, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'DB Backup', href: '/database-backup', icon: Database, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Admin Mgmt', href: '/admin/users', icon: UserCog, roles: ['SUPER_ADMIN'] },
            { name: 'IP Whitelist', href: '/admin/ip-whitelist', icon: ShieldCheck, roles: ['SUPER_ADMIN'] },
            { name: 'Commission Config', href: '/admin/commission-config', icon: Percent, roles: ['SUPER_ADMIN'] },
          ],
        },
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
      items: section.items
        .filter(item => {
          if (!item.roles) return true
          return item.roles.includes(role)
        })
        .map(item => {
          if (item.children) {
            return {
              ...item,
              children: item.children.filter(child => {
                if (!child.roles) return true
                return child.roles.includes(role)
              }),
            }
          }
          return item
        })
        .filter(item => !item.children || item.children.length > 0),
    }))
    // A section this role can open nothing in is left out.
    .filter(section => section.items.length > 0)
}

function flattenSectionItems(section: Section): { name: string; href: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; group?: string }[] {
  return section.items.flatMap(item => {
    if (item.children) {
      return item.children.map(child => ({ ...child, group: item.name }))
    }
    return item.href ? [{ name: item.name, href: item.href, icon: item.icon }] : []
  })
}

/** Short names shown under the rail icons (section keys stay as they are for routing / roles). */
const SECTION_LABELS: Record<string, string> = { Main: 'Home' }

export default function Sidebar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useGuardedNavigate()
  const sections = useFilteredSections()
  const [selectedSection, setSelectedSection] = useState<string | null>(null)
  const [seenPath, setSeenPath] = useState(location.pathname)
  const aside = useRef<HTMLElement>(null)
  /** What opened the menu, to go back to; and whether the keyboard did, so focus should follow it in. */
  const opener = useRef<HTMLElement | null>(null)
  const focusMenu = useRef(false)

  // Going to another page closes the menu.
  if (seenPath !== location.pathname) {
    setSeenPath(location.pathname)
    setSelectedSection(null)
  }

  useEffect(() => {
    if (!selectedSection) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      setSelectedSection(null)
      opener.current?.focus()
    }
    const onPress = (event: PointerEvent) => {
      if (!aside.current?.contains(event.target as Node)) setSelectedSection(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPress)
    }
  }, [selectedSection])
  const [profile, setProfile] = useState<ProfileResponse | null>(null)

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

  const activeSection = useMemo(() => {
    for (const section of sections) {
      for (const item of section.items) {
        if (item.href) {
          if (item.href === '/') {
            if (location.pathname === '/') return section.name
          } else if (location.pathname === item.href || location.pathname.startsWith(item.href + '/')) {
            return section.name
          }
        }
        if (item.children) {
          for (const child of item.children) {
            if (location.pathname === child.href || location.pathname.startsWith(child.href + '/')) {
              return section.name
            }
          }
        }
      }
    }
    return null
  }, [sections, location.pathname])

  /** Where a section with only one page goes; null when there are pages to choose between. */
  const getSectionHref = (section: Section): string | null => {
    const pages = flattenSectionItems(section)
    return pages.length === 1 ? pages[0].href : null
  }

  const openMenu = (name: string, event: MouseEvent<HTMLButtonElement>) => {
    opener.current = event.currentTarget
    // A click made by the keyboard has no click count.
    focusMenu.current = event.detail === 0
    setSelectedSection(name)
  }

  const handleSectionClick = (section: Section, event: MouseEvent<HTMLButtonElement>) => {
    const directHref = getSectionHref(section)
    if (directHref) {
      navigate(directHref)
      setSelectedSection(null)
    } else if (selectedSection === section.name) {
      setSelectedSection(null)
    } else {
      openMenu(section.name, event)
    }
  }

  /** The bottom button opens the menu for where you are, else the first one there is. */
  const toggleMenu = (event: MouseEvent<HTMLButtonElement>) => {
    if (selectedSection) {
      setSelectedSection(null)
      return
    }
    const menus = sections.filter(s => !getSectionHref(s))
    // Roles with only single pages still need the menu: it holds Log out.
    const target = menus.find(s => s.name === activeSection) ?? menus[0] ?? sections[0]
    if (target) openMenu(target.name, event)
  }

  const handleItemClick = (href: string) => {
    navigate(href)
    setSelectedSection(null)
  }

  const currentSection = sections.find(s => s.name === selectedSection)
  const currentItems = currentSection ? flattenSectionItems(currentSection) : []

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
    <aside ref={aside} className="fixed inset-y-0 left-0 z-50">
      <div className="relative h-full flex">
        {/* Icon bar - always 80px */}
        <div className="w-[80px] h-full bg-sidebar-rail text-sidebar-rail-foreground border-r border-black/5 flex flex-col py-4 items-center shrink-0 relative z-50">
          <button onClick={() => navigate('/settings')} className="mt-0 mb-5 shrink-0" aria-label="Ebee settings">
            <picture>
              <source srcSet="/logo.webp" type="image/webp" />
              <img src="/logo.png" alt="Ebee" width="40" height="34" className="w-10 drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]" />
            </picture>
          </button>

          <div className="flex-1 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] flex flex-col items-center">
            {/* Icon + visible name: operators shouldn't have to hover to find a section. */}
            <nav aria-label="Main navigation" className="flex flex-col items-center gap-2">
            {sections.map((section) => {
              const Icon = section.icon
              const isActive = activeSection === section.name
              const label = SECTION_LABELS[section.name] ?? section.name
              return (
                <button
                  key={section.name}
                  type="button"
                  onClick={event => handleSectionClick(section, event)}
                  aria-expanded={getSectionHref(section) ? undefined : selectedSection === section.name}
                  aria-label={label}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'w-16 py-1.5 flex flex-col items-center gap-1 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? 'bg-white/70 text-sidebar-rail-foreground font-medium'
                      : 'text-sidebar-rail-foreground hover:bg-white/25'
                  )}
                >
                  <Icon className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                  <span className="text-xs leading-none">{label}</span>
                </button>
              )
            })}
            </nav>
          </div>

          <div className="mt-auto pt-3 border-t border-black/10 flex flex-col items-center gap-1">
            <button
              onClick={() => { navigate('/settings'); setSelectedSection(null) }}
              className="w-11 h-11 grid place-items-center rounded-lg transition-colors text-sidebar-rail-foreground hover:bg-white/25"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={toggleMenu}
              aria-expanded={!!selectedSection}
              className="w-11 h-11 grid place-items-center rounded-lg transition-colors text-sidebar-rail-foreground hover:bg-white/25"
              title={selectedSection ? 'Close panel' : 'Open panel'}
              aria-label={selectedSection ? 'Close menu panel' : 'Open menu panel'}
            >
              {selectedSection ? <PanelLeftClose className="w-5 h-5" strokeWidth={2} /> : <PanelLeftOpen className="w-5 h-5" strokeWidth={2} />}
            </button>
          </div>
        </div>

        {/* Sliding panel */}
        <div inert={!selectedSection} className={cn(
          'absolute top-0 bottom-0 left-[80px] w-[220px] bg-sidebar-panel rounded-r-xl flex flex-col overflow-y-auto transition-all duration-300 shadow-xl z-40',
          selectedSection ? 'opacity-100 translate-x-0 delay-100' : 'opacity-0 -translate-x-4 pointer-events-none'
        )}>
          {/* Profile header */}
          <div className="flex items-center gap-3 px-4 pt-5 pb-4 shrink-0">
            <Avatar className="h-9 w-9 shrink-0">
              <AvatarImage src={profile?.profilePictureUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <div className="border-t border-sidebar-rail/70 mx-4 mb-2" />

          {/* Section label */}
          <div className="px-4 pt-5 pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {selectedSection}
            </p>
          </div>

          {/* Nav items */}
          <nav className="flex-1 px-2.5 pb-4 overflow-y-auto">
            <AnimatePresence mode="wait">
              {selectedSection && currentItems.length > 0 ? (
                <motion.div
                  key={selectedSection}
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-1"
                >
                  {currentItems.map((item, i) => {
                    const Icon = item.icon
                    // Only the most specific matching link is active (so /finance doesn't also light up on /finance/accounts).
                    const matches = (href: string) => location.pathname === href || location.pathname.startsWith(href + '/')
                    const isActive = matches(item.href) && !currentItems.some(o => o.href.length > item.href.length && matches(o.href))
                    // Group heading where a new group of children starts (only when the section has more than one group).
                    const groups = new Set(currentItems.map(x => x.group).filter(Boolean))
                    const heading = groups.size > 1 && item.group && item.group !== currentItems[i - 1]?.group ? item.group : null
                    return (
                      <motion.div key={item.href} variants={staggerItem}>
                        {heading && <p className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">{heading}</p>}
                        <button
                          ref={i === 0 ? el => { if (el && focusMenu.current) { focusMenu.current = false; el.focus() } } : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => handleItemClick(item.href)}
                          className={cn(
                            'flex items-center gap-2.5 h-9 w-full px-3 text-sm rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'bg-sidebar-rail text-foreground font-medium'
                              : 'text-muted-foreground hover:bg-sidebar-rail/50 hover:text-foreground'
                          )}
                        >
                          <Icon className="w-5 h-5 shrink-0" strokeWidth={2} />
                          {item.name}
                        </button>
                      </motion.div>
                    )
                  })}
                </motion.div>
              ) : (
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

          {/* Logout */}
          <div className="px-2.5 pb-4 border-t border-sidebar-rail/70 pt-3">
            <button
              onClick={handleLogout}
              className="flex items-center gap-2.5 h-9 w-full px-3 text-sm rounded-lg transition-colors text-muted-foreground hover:bg-sidebar-rail/50 hover:text-foreground"
            >
              <LogOut className="w-5 h-5 shrink-0" strokeWidth={2} />
              Log out
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}
