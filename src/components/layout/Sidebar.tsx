import { useState, useEffect, useMemo, useRef, type MouseEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { useGuardedNavigate } from '@/lib/leaveGuard'
import { motion, AnimatePresence } from 'motion/react'
import { Activity, BadgeCheck, SlidersHorizontal, Tags, Landmark, Truck, Handshake, Calendar, Database, Shield, Percent, Receipt, Package, Inbox, MailOpen, Send, Megaphone, Bot, Store, Factory, LayoutDashboard, Navigation, LogOut, ClipboardList, Layers, Settings, PanelLeftClose, PanelLeftOpen, CreditCard, Wallet, UserCog, ShoppingCart, Mail, Boxes, Users, UserCheck, MapPin, ShieldCheck, Scale, Clock, Route, BookOpen, ShoppingBag, ArrowLeftRight, BadgeDollarSign, Warehouse, HandCoins, ScrollText, Pin, PinOff, Search } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { profileService, type ProfileResponse } from '@/services/profileService'
import type { Role } from '../../types'
import { useSidebarPinned } from '@/lib/sidebarPin'
import NavSearch, { type NavSearchPage } from './NavSearch'
import './sidebar.css'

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
      roles: ['SUPER_ADMIN', 'ADMIN'],
    },
    {
      name: 'Orders',
      icon: ShoppingCart,
      items: [
        { name: 'Orders', href: '/orders', icon: ShoppingCart },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT'],
    },
    {
      name: 'Delivery',
      icon: Truck,
      items: [
        {
          name: 'Delivery',
          icon: Truck,
          children: [
            { name: 'Deliveries', href: '/delivery', icon: Truck },
            { name: 'Trips', href: '/trips', icon: Route, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Live tracking', href: '/tracking', icon: MapPin, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'DRIVER'],
    },
    {
      name: 'Products',
      icon: Package,
      items: [
        {
          name: 'Catalog',
          icon: Package,
          children: [
            { name: 'All products', href: '/products', icon: Package },
            { name: 'Categories', href: '/categories', icon: Tags, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Brands', href: '/brands', icon: BadgeCheck, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Combos', href: '/combos', icon: Layers, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Units', href: '/units', icon: Scale, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Variation templates', href: '/variation-templates', icon: SlidersHorizontal, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Pricing', href: '/pricing', icon: BadgeDollarSign, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Shop',
      icon: ShoppingBag,
      items: [
        {
          name: 'Storefront',
          icon: ShoppingBag,
          children: [
            { name: 'Banners', href: '/online-shop/banners', icon: Megaphone },
            { name: 'Reviews', href: '/online-shop/reviews', icon: BadgeCheck },
          ],
        },
        {
          name: 'Checkout',
          icon: ShoppingCart,
          children: [
            { name: 'Delivery fees', href: '/online-shop/delivery-fees', icon: Truck },
            { name: 'Vouchers', href: '/online-shop/vouchers', icon: Percent },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN'],
    },
    {
      name: 'Inventory',
      icon: Warehouse,
      items: [
        {
          name: 'Stock',
          icon: Boxes,
          children: [
            { name: 'Stock on hand', href: '/stock', icon: Boxes },
            { name: 'Expiry', href: '/stock-control', icon: Clock },
            { name: 'Locations', href: '/locations', icon: MapPin },
            { name: 'Transfers', href: '/stock-transfers', icon: ArrowLeftRight },
            { name: 'Adjustments', href: '/stock-adjustments', icon: ClipboardList },
          ],
        },
        {
          name: 'Production',
          icon: Factory,
          children: [
            { name: 'Production runs', href: '/production', icon: Factory },
            { name: 'Recipes', href: '/production/recipes', icon: ScrollText },
          ],
        },
        {
          name: 'Purchasing',
          icon: ClipboardList,
          children: [
            { name: 'Purchase orders', href: '/purchase-orders', icon: ClipboardList },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN'],
    },
    {
      name: 'Accounts',
      icon: Users,
      items: [
        {
          name: 'Accounts',
          icon: Users,
          children: [
            { name: 'Customers', href: '/customers', icon: Handshake, roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT'] },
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
            { name: 'Customer balances', href: '/customer-money', icon: Wallet, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
        {
          name: 'Money out',
          icon: Receipt,
          children: [
            { name: 'Supplier dues', href: '/supplier-dues', icon: HandCoins, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Expenses', href: '/expenses', icon: Receipt },
            { name: 'Commissions', href: '/commissions', icon: CreditCard, roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT'] },
          ],
        },
        {
          name: 'Books',
          icon: BookOpen,
          children: [
            { name: 'Bank and cash', href: '/finance/accounts', icon: Landmark, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Ledgers', href: '/accounting/ledgers', icon: BookOpen, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Statements', href: '/finance/statements', icon: Scale, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'VAT', href: '/finance/vat', icon: Percent, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Periods', href: '/accounting', icon: Calendar, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Balance check', href: '/accounting/checks', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Calendar',
      icon: Calendar,
      items: [
        { name: 'Calendar', href: '/calendar', icon: Calendar },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN'],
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
            { name: 'Database backup', href: '/database-backup', icon: Database, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Admin users', href: '/admin/users', icon: UserCog, roles: ['SUPER_ADMIN'] },
            { name: 'IP whitelist', href: '/admin/ip-whitelist', icon: ShieldCheck, roles: ['SUPER_ADMIN'] },
            { name: 'Commission config', href: '/admin/commission-config', icon: Percent, roles: ['SUPER_ADMIN'] },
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

/** One calm ease-out for every sidebar highlight that moves. */
const GLIDE = { duration: 0.2, ease: [0.22, 1, 0.36, 1] } as const

/** Short names shown under the rail icons (section keys stay as they are for routing / roles). */
const SECTION_LABELS: Record<string, string> = { Main: 'Home' }

/** How each rail icon moves, once, when pointed at (see sidebar.css). */
const SECTION_MOTION: Record<string, string> = {
  Main: 'nav-lift', Orders: 'nav-drive', Delivery: 'nav-drive', Products: 'nav-lift', Shop: 'nav-tilt', Inventory: 'nav-lift',
  Accounts: 'nav-tilt', Finance: 'nav-lift', Calendar: 'nav-tilt', Inbox: 'nav-lift', Admin: 'nav-tilt',
}

/** Where a section with only one page goes; null when there are pages to choose between. */
function getSectionHref(section: Section): string | null {
  const pages = flattenSectionItems(section)
  return pages.length === 1 ? pages[0].href : null
}

/** A real link. A plain click goes through the leave guard; Cmd/Ctrl/middle-click and "copy link" stay with the browser. */
function GuardedLink({ href, onGo, ...props }: { href: string; onGo: (href: string) => void } & Omit<React.ComponentProps<'a'>, 'href' | 'onClick'>) {
  return (
    <a
      href={href}
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onGo(href)
      }}
      {...props}
    />
  )
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useGuardedNavigate()
  const sections = useFilteredSections()
  const [pinned, setPinned] = useSidebarPinned()
  const [selectedSection, setSelectedSection] = useState<string | null>(null)
  const [pinnedSection, setPinnedSection] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [hoverHref, setHoverHref] = useState<string | null>(null)
  const [hoverSection, setHoverSection] = useState<string | null>(null)
  const [seenPath, setSeenPath] = useState(location.pathname)
  const aside = useRef<HTMLElement>(null)
  /** What opened the menu, to go back to; and whether the keyboard did, so focus should follow it in. */
  const opener = useRef<HTMLElement | null>(null)
  const focusMenu = useRef(false)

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

  // Going to another page closes the menu.
  if (seenPath !== location.pathname) {
    setSeenPath(location.pathname)
    setSelectedSection(null)
  }

  // A pinned panel follows you: it shows the section of the page you are on, and keeps the last one on single-page sections.
  const activeMenu = sections.find(s => s.name === activeSection && !getSectionHref(s))
  if (activeMenu && pinnedSection !== activeMenu.name) setPinnedSection(activeMenu.name)

  const panelSection = selectedSection
    ?? (pinned ? pinnedSection ?? sections.find(s => !getSectionHref(s))?.name ?? sections[0]?.name ?? null : null)
  const panelVisible = pinned || !!selectedSection

  useEffect(() => {
    if (!selectedSection || pinned) return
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
  }, [selectedSection, pinned])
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

  const searchPages = useMemo<NavSearchPage[]>(() => {
    const seen = new Set<string>()
    return sections.flatMap(section =>
      flattenSectionItems(section).map(page => ({
        name: page.name,
        href: page.href,
        icon: page.icon,
        section: SECTION_LABELS[section.name] ?? section.name,
      }))
    ).filter(page => !seen.has(page.href) && !!seen.add(page.href))
  }, [sections])

  const openMenu = (name: string, event: MouseEvent<HTMLButtonElement>) => {
    opener.current = event.currentTarget
    // A click made by the keyboard has no click count.
    focusMenu.current = event.detail === 0
    setSelectedSection(name)
  }

  const handleSectionClick = (section: Section, event: MouseEvent<HTMLButtonElement>) => {
    if (selectedSection === section.name && !pinned) {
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

  const currentSection = sections.find(s => s.name === panelSection)
  const currentItems = currentSection ? flattenSectionItems(currentSection) : []

  return (
    <aside ref={aside} className="fixed inset-y-0 left-0 z-50">
      <div className="relative h-full flex">
        {/* Icon bar - always 80px */}
        <div className="w-[80px] h-full bg-sidebar text-foreground border-r border-border flex flex-col py-4 items-center shrink-0 relative z-50">
          <GuardedLink href="/" onGo={handleItemClick} className="mt-0 mb-5 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Ebee home">
            <picture>
              <source srcSet="/logo.webp" type="image/webp" />
              <img src="/logo.png" alt="" width="40" height="34" className="nav-tilt w-10 drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]" />
            </picture>
          </GuardedLink>

          <div className="relative flex-1 min-h-0 w-full">
            <div className="h-full overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] flex flex-col items-center">
              {/* Icon + visible name: operators shouldn't have to hover to find a section. */}
              <nav aria-label="Main navigation" onPointerLeave={() => setHoverSection(null)} className="flex flex-col items-center gap-1 pb-6">
              {sections.map((section) => {
                const Icon = section.icon
                const isActive = activeSection === section.name
                const label = SECTION_LABELS[section.name] ?? section.name
                const directHref = getSectionHref(section)
                const className = cn(
                  SECTION_MOTION[section.name],
                  'nav-press relative w-16 py-1.5 flex flex-col items-center gap-1 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'text-sidebar-rail-foreground font-medium'
                    : 'text-foreground'
                )
                const content = (
                  <>
                    {isActive && <motion.span layoutId="rail-active" aria-hidden="true" transition={GLIDE} className="absolute inset-0 rounded-lg bg-sidebar-rail" />}
                    <AnimatePresence>
                      {!isActive && hoverSection === section.name && (
                        <motion.span
                          layoutId="rail-hover"
                          aria-hidden="true"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={GLIDE}
                          className="absolute inset-0 rounded-lg bg-muted"
                        />
                      )}
                    </AnimatePresence>
                    <Icon className="relative w-5 h-5" strokeWidth={2} aria-hidden="true" />
                    <span className="relative text-xs leading-none">{label}</span>
                  </>
                )
                return directHref ? (
                  <GuardedLink
                    key={section.name}
                    href={directHref}
                    onGo={handleItemClick}
                    onPointerEnter={() => setHoverSection(section.name)}
                    aria-current={isActive ? 'page' : undefined}
                    className={className}
                  >
                    {content}
                  </GuardedLink>
                ) : (
                  <button
                    key={section.name}
                    type="button"
                    onClick={event => handleSectionClick(section, event)}
                    onPointerEnter={() => setHoverSection(section.name)}
                    aria-expanded={panelVisible && panelSection === section.name}
                    aria-label={label}
                    aria-current={isActive ? 'page' : undefined}
                    className={className}
                  >
                    {content}
                  </button>
                )
              })}
              </nav>
            </div>
            {/* Shows there is more below when the window is short. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-sidebar to-transparent" />
          </div>

          <div className="mt-auto pt-3 border-t border-border flex flex-col items-center gap-1">
            <GuardedLink
              href="/settings"
              onGo={handleItemClick}
              className="nav-gear nav-press w-11 h-11 grid place-items-center rounded-lg transition-colors text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" strokeWidth={2} />
            </GuardedLink>
            {!pinned && (
              <button
                type="button"
                onClick={toggleMenu}
                aria-expanded={!!selectedSection}
                className="nav-press w-11 h-11 grid place-items-center rounded-lg transition-colors text-foreground hover:bg-muted"
                title={selectedSection ? 'Close panel' : 'Open panel'}
                aria-label={selectedSection ? 'Close menu panel' : 'Open menu panel'}
              >
                {selectedSection ? <PanelLeftClose className="w-5 h-5" strokeWidth={2} /> : <PanelLeftOpen className="w-5 h-5" strokeWidth={2} />}
              </button>
            )}
          </div>
        </div>

        {/* Panel: slides out over the page, or stays open beside it when pinned */}
        <div inert={!panelVisible} className={cn(
          'absolute top-0 bottom-0 left-[80px] w-[220px] bg-sidebar-panel flex flex-col overflow-y-auto transition-all duration-200 ease-(--ease-out) z-40',
          pinned ? 'border-r border-border' : 'rounded-r-xl shadow-xl',
          panelVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'
        )}>
          {/* Section label and pin */}
          <div className="flex items-center justify-between px-4 pt-5 pb-2 shrink-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {panelSection ? (SECTION_LABELS[panelSection] ?? panelSection) : ''}
            </p>
            <button
              type="button"
              onClick={() => setPinned(!pinned)}
              aria-pressed={pinned}
              aria-label={pinned ? 'Unpin panel' : 'Pin panel open'}
              title={pinned ? 'Unpin panel' : 'Pin panel open'}
              className="nav-press h-7 w-7 grid place-items-center rounded-md text-muted-foreground hover:bg-sidebar-panel-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={pinned ? 'unpin' : 'pin'}
                  initial={{ opacity: 0, rotate: -35, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  transition={GLIDE}
                >
                  {pinned ? <PinOff className="w-4 h-4" strokeWidth={2} /> : <Pin className="w-4 h-4" strokeWidth={2} />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

          <div className="px-2.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-9 w-full px-3 text-sm rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Jump to page
              <kbd className="ml-auto text-xs border border-border rounded px-1.5">⌘K</kbd>
            </button>
          </div>

          {/* Nav items */}
          <nav aria-label={panelSection ?? 'Section pages'} className="flex-1 px-2.5 pb-4 overflow-y-auto">
            <AnimatePresence mode="wait">
              {panelSection && currentItems.length > 0 ? (
                <motion.div
                  key={panelSection}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  onPointerLeave={() => setHoverHref(null)}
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
                      <div key={item.href}>
                        {heading && <p className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">{heading}</p>}
                        <GuardedLink
                          href={item.href}
                          onGo={handleItemClick}
                          ref={i === 0 ? el => { if (el && focusMenu.current) { focusMenu.current = false; el.focus() } } : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          onPointerEnter={() => setHoverHref(item.href)}
                          className={cn(
                            'nav-press nav-shift relative flex items-center h-9 w-full px-3 text-sm rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'text-foreground font-medium'
                              : 'text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {isActive && <motion.span layoutId="panel-active" aria-hidden="true" transition={GLIDE} className="absolute inset-0 rounded-lg bg-sidebar-rail" />}
                          <AnimatePresence>
                            {!isActive && hoverHref === item.href && (
                              <motion.span
                                layoutId="panel-hover"
                                aria-hidden="true"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={GLIDE}
                                className="absolute inset-0 rounded-lg bg-sidebar-panel-hover"
                              />
                            )}
                          </AnimatePresence>
                          {/* The pages follow one another in. The highlight stays out of it, so its glide is measured right. */}
                          <span className="nav-enter relative flex items-center gap-2.5" style={{ animationDelay: `${i * 14}ms` }}>
                            <Icon className="w-5 h-5 shrink-0" strokeWidth={2} />
                            {item.name}
                          </span>
                        </GuardedLink>
                      </div>
                    )
                  })}
                </motion.div>
              ) : (
                <motion.p
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-3 text-xs text-muted-foreground"
                >
                  Select a section
                </motion.p>
              )}
            </AnimatePresence>
          </nav>

          {/* Profile and log out */}
          <div className="flex items-center gap-3 px-4 py-3 border-t border-border shrink-0">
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
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="nav-press nav-shift h-8 w-8 grid place-items-center rounded-md text-muted-foreground hover:bg-sidebar-panel-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
      <NavSearch pages={searchPages} open={searchOpen} onOpenChange={setSearchOpen} onPick={handleItemClick} />
    </aside>
  )
}
