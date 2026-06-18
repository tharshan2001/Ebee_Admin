import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { staggerContainer, staggerItem } from '../../lib/animation'
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Truck,
  Navigation,
  BarChart3,
  Package,
  Tags,
  ChevronDown,
  CalendarDays,
  Mails,
  Handshake,
  Database,
  Shield,
  Percent,
} from 'lucide-react'
import { IconCoins, IconReceipt } from '@tabler/icons-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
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
  items: NavItem[]
  roles?: Role[]
}

function useFilteredSections() {
  const { user } = useAuth()
  const role = user?.role

  const allSections: Section[] = [
    {
      name: 'Main',
      items: [
        { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      ],
    },
    {
      name: 'Operations',
      items: [
        {
          name: 'Products',
          icon: Package,
          children: [
            { name: 'All Products', href: '/products', icon: Package },
            { name: 'Categories', href: '/products/categories', icon: Tags },
          ],
        },
        { name: 'Orders', href: '/orders', icon: ShoppingCart },
        { name: 'Delivery', href: '/delivery', icon: Truck },
      ],
      roles: ['ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Accounts',
      items: [
        { name: 'Customers', href: '/customers', icon: Handshake },
        { name: 'Agents', href: '/agents', icon: Users },
        { name: 'Drivers', href: '/drivers', icon: Navigation },
      ],
      roles: ['ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Finance',
      items: [
        { name: 'Commissions', href: '/commissions', icon: IconCoins },
        { name: 'Expenses', href: '/expenses', icon: IconReceipt },
        { name: 'Reports', href: '/reports', icon: BarChart3 },
      ],
      roles: ['ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Tools',
      items: [
        { name: 'Calendar', href: '/calendar', icon: CalendarDays },
        { name: 'Messaging', href: '/messaging', icon: Mails },
      ],
      roles: ['ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Admin',
      items: [
        { name: 'DB Backup', href: '/database-backup', icon: Database },
      ],
      roles: ['ADMIN', 'AGENT', 'DRIVER'],
    },
    {
      name: 'Super Admin',
      items: [
        { name: 'Admin Mgmt', href: '/admin/users', icon: Shield },
        { name: 'Commission Config', href: '/admin/commission-config', icon: Percent },
      ],
      roles: ['SUPER_ADMIN'],
    },
  ]

  if (!role) return []

  return allSections.filter(section => {
    if (!section.roles) return true
    return section.roles.includes(role)
  })
}

export default function Sidebar() {
  const location = useLocation()
  const isProductsActive = location.pathname.startsWith('/products')
  const [productsOpen, setProductsOpen] = useState(isProductsActive)
  const sections = useFilteredSections()

  function renderNavItem(item: NavItem) {
    if (item.children) {
      return (
        <>
          <button
            onClick={() => setProductsOpen(!productsOpen)}
            className={cn(
              isProductsActive && !productsOpen
                ? 'bg-brand-green/10 border border-brand-green/20 text-sidebar-accent-foreground font-medium'
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              'group flex w-full items-center gap-x-3.5 rounded-lg px-4 py-2 text-sm'
            )}
          >
            <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="flex-1 text-left">{item.name}</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform text-muted-foreground',
                productsOpen && 'rotate-180'
              )}
            />
          </button>
          <AnimatePresence initial={false}>
            {productsOpen && (
              <motion.ul
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15, ease: 'easeInOut' }}
                className="mt-0.5 space-y-0.5 pl-9 overflow-hidden"
              >
                {item.children.map((child) => (
                  <li key={child.name}>
                    <NavLink
                      to={child.href}
                      end
                      className={({ isActive }) =>
                        cn(
                          isActive
                            ? 'bg-brand-green/10 border border-brand-green/20 text-sidebar-accent-foreground font-medium'
                            : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                          'group flex items-center gap-x-3 rounded-lg px-4 py-2 text-sm'
                        )
                      }
                    >
                      <child.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {child.name}
                    </NavLink>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </>
      )
    }

    return (
      <NavLink
        to={item.href!}
        end={item.href === '/'}
        className={({ isActive }) =>
          cn(
            isActive
              ? 'bg-brand-green/10 border border-brand-green/20 text-sidebar-accent-foreground font-medium'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            'group flex gap-x-3.5 rounded-lg px-4 py-2 text-sm'
          )
        }
      >
        <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {item.name}
      </NavLink>
    )
  }

  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 border-r border-border bg-background px-4 pb-4">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-1">
          <img src="/logo.png" alt="Ebee" className="h-9 w-auto" />
          <span className="text-lg font-semibold text-foreground">Ebee Portal</span>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-4">
            {sections.map((section) => (
              <li key={section.name}>
                <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-sidebar-foreground">
                  {section.name}
                </p>
                <motion.ul
                  role="list"
                  variants={staggerContainer}
                  initial={false}
                  animate="visible"
                  className="space-y-0.5"
                >
                  {section.items.map((item) => (
                    <motion.div key={item.name} variants={staggerItem}>
                      {renderNavItem(item)}
                    </motion.div>
                  ))}
                </motion.ul>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
