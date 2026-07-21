import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Tags, Landmark, Truck, Handshake, Calendar, Database, Shield, Percent, Receipt, Package, Store, Factory, LayoutDashboard, Navigation, LogOut, ClipboardList, Layers, Settings, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { CreditCardIcon, WalletIcon, UserCogIcon, ShoppingCartIcon, MailIcon, RocketIcon, BoxesIcon, UsersIcon, UserCheckIcon, MapPinIcon, ShieldCheckIcon } from '@animateicons/react/lucide'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { SidebarNav, type NavGroupData } from '@/components/ui/dashboard-sidebar'
import type { Role } from '../../types'

interface NavItem {
  name: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  children?: { name: string; href: string; icon: React.ComponentType<{ className?: string }>; roles?: Role[] }[]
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
        {
          name: 'Orders',
          icon: ShoppingCartIcon,
          children: [
            { name: 'Orders', href: '/orders', icon: ShoppingCartIcon },
          ],
        },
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
            { name: 'Live Tracking', href: '/tracking', icon: MapPinIcon, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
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
            { name: 'Combos', href: '/combos', icon: Layers, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Accounts',
      icon: UsersIcon,
      items: [
        {
          name: 'Accounts',
          icon: UsersIcon,
          children: [
            { name: 'Customers', href: '/customers', icon: Handshake },
            { name: 'Suppliers', href: '/suppliers', icon: Store },
            { name: 'Agents', href: '/agents', icon: UserCheckIcon },
            { name: 'Drivers', href: '/drivers', icon: Navigation },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Purchasing',
      icon: Factory,
      items: [
        {
          name: 'Purchasing',
          icon: Factory,
          children: [
            { name: 'Purchase Orders', href: '/purchase-orders', icon: ClipboardList },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Finance',
      icon: Landmark,
      items: [
        {
          name: 'Finance',
          icon: Landmark,
          children: [
            { name: 'Commissions', href: '/commissions', icon: CreditCardIcon },
            { name: 'Expenses', href: '/expenses', icon: Receipt },
            { name: 'Customer Dues', href: '/customer-dues', icon: WalletIcon, roles: ['SUPER_ADMIN', 'ADMIN'] },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Tools',
      icon: RocketIcon,
      items: [
        {
          name: 'Tools',
          icon: RocketIcon,
          children: [
            { name: 'Calendar', href: '/calendar', icon: Calendar },
            { name: 'Messaging', href: '/messaging', icon: MailIcon },
          ],
        },
      ],
      roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Admin',
      icon: Shield,
      items: [
        {
          name: 'Admin',
          icon: Shield,
          children: [
            { name: 'DB Backup', href: '/database-backup', icon: Database },
            { name: 'Admin Mgmt', href: '/admin/users', icon: UserCogIcon, roles: ['SUPER_ADMIN'] },
            { name: 'IP Whitelist', href: '/admin/ip-whitelist', icon: ShieldCheckIcon, roles: ['SUPER_ADMIN'] },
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
}

function sectionsToNavGroups(sections: Section[]): NavGroupData[] {
  return sections.map(section => {
    const hasNestedItems = section.items.some(i => i.children && i.children.length > 0)
    if (hasNestedItems) {
      return {
        heading: section.name,
        items: section.items.map(item => {
          if (item.children) {
            return {
              id: item.name,
              title: item.name,
              icon: item.icon,
              children: item.children.map(child => ({
                id: child.href,
                title: child.name,
                icon: child.icon,
              })),
            }
          }
          return {
            id: item.href ?? item.name,
            title: item.name,
            icon: item.icon,
          }
        }),
      }
    }
    const flatItems = section.items.flatMap(item => {
      if (item.children) {
        return item.children.map(child => ({
          id: child.href,
          title: child.name,
          icon: child.icon,
        }))
      }
      return [{
        id: item.href ?? item.name,
        title: item.name,
        icon: item.icon,
      }]
    })
    return {
      heading: section.name === 'Main' ? undefined : section.name,
      items: flatItems,
    }
  })
}

export default function Sidebar({ collapsed, onToggleCollapse }: { collapsed: boolean; onToggleCollapse: () => void }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const sections = useFilteredSections()

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  const activeId = useMemo(() => {
    for (const section of sections) {
      for (const item of section.items) {
        if (item.href) {
          if (item.href === '/') {
            if (location.pathname === '/') return item.href
          } else if (location.pathname.startsWith(item.href)) {
            return item.href
          }
        }
        if (item.children) {
          for (const child of item.children) {
            if (location.pathname.startsWith(child.href)) {
              return child.href
            }
          }
        }
      }
    }
    return '/'
  }, [sections, location.pathname])

  const navGroups = useMemo(() => sectionsToNavGroups(sections), [sections])

  const bottomItems = [
    { id: '/settings', title: 'Settings', icon: Settings, shortcut: '⌘,' },
    { id: 'logout', title: 'Log out', icon: LogOut },
  ]

  const handleSelect = (id: string) => {
    if (id === 'logout') {
      handleLogout()
      return
    }
    if (id.startsWith('/')) {
      navigate(id)
    }
  }

  return (
    <aside className={cn('fixed inset-y-0 left-0 z-50 transition-all duration-[400ms]', collapsed ? 'w-[80px]' : 'w-[260px]')}>
      <div className="relative h-full bg-card/50 border-r border-border/50 rounded-tr-lg overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-[3px] bg-gradient-to-b from-transparent via-black/15 to-transparent backdrop-blur-[2px] pointer-events-none z-20" />
        <SidebarNav
          activeId={activeId}
          onSelect={handleSelect}
          navGroups={navGroups}
          bottomItems={bottomItems}
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
        <button
          onClick={onToggleCollapse}
          className={cn(
            'absolute top-3 z-30 w-9 h-9 grid place-items-center rounded-lg transition-colors text-muted-foreground hover:bg-primary/10 hover:text-primary',
            collapsed ? 'left-1/2 -translate-x-1/2' : 'right-3'
          )}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} /> : <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />}
        </button>
      </div>
    </aside>
  )
}
