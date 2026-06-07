import { useState, useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Truck,
  Navigation,
  DollarSign,
  BarChart3,
  Package,
  UserCheck,
  Settings,
  Tags,
  ChevronDown,
  CalendarDays,
  MessageSquare,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { reminderService } from '@/services/reminderService'
import type { Reminder } from '@/types/reminder'

interface NavItem {
  name: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  children?: { name: string; href: string; icon: React.ComponentType<{ className?: string }> }[]
}

const sections: { name: string; items: NavItem[] }[] = [
  {
    name: 'Main',
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    ],
  },
  {
    name: 'Accounts',
    items: [
      { name: 'Customers', href: '/customers', icon: UserCheck },
      { name: 'Agents', href: '/agents', icon: Users },
      { name: 'Drivers', href: '/drivers', icon: Navigation },
    ],
  },
  {
    name: 'Operations',
    items: [
      { name: 'Orders', href: '/orders', icon: ShoppingCart },
      { name: 'Delivery', href: '/delivery', icon: Truck },
      {
        name: 'Products',
        icon: Package,
        children: [
          { name: 'All Products', href: '/products', icon: Package },
          { name: 'Categories', href: '/products/categories', icon: Tags },
        ],
      },
    ],
  },
  {
    name: 'Finance',
    items: [
      { name: 'Commissions', href: '/commissions', icon: DollarSign },
      { name: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    name: 'Tools',
    items: [
      { name: 'Calendar', href: '/calendar', icon: CalendarDays },
      { name: 'Messaging', href: '/messaging', icon: MessageSquare },
    ],
  },
]

function TodayWidget() {
  const navigate = useNavigate()
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    reminderService.getTodayReminders()
      .then(setReminders)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const priorityColor = (p: string) => {
    if (p === 'HIGH') return 'bg-destructive'
    if (p === 'MEDIUM') return 'bg-brand-yellow-deep'
    return 'bg-steel'
  }

  return (
    <div className="px-3 py-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground">
        Today&apos;s Reminders
      </p>
      <div className="rounded-lg border border-border bg-surface/50 p-2.5">
        {loading ? (
          <div className="space-y-2 py-1">
            <div className="h-3 w-full animate-pulse rounded bg-border" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-border" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border" />
          </div>
        ) : reminders.length === 0 ? (
          <p className="py-1 text-center text-[11px] text-muted-foreground">No reminders today</p>
        ) : (
          <div className="space-y-1.5">
            {reminders.slice(0, 3).map((r) => (
              <div key={r.id} className="flex items-center gap-2 text-xs">
                <div className={cn('h-1.5 w-1.5 shrink-0 rounded-full', priorityColor(r.priority))} />
                {r.reminderTime && (
                  <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                    {r.reminderTime.slice(0, 5)}
                  </span>
                )}
                <span className="truncate text-foreground">{r.title}</span>
              </div>
            ))}
            {reminders.length > 3 && (
              <div className="text-[10px] text-muted-foreground pt-1 pl-[18px]">
                +{reminders.length - 3} more
              </div>
            )}
            <button
              onClick={() => navigate('/calendar')}
              className="mt-1.5 w-full rounded-md bg-primary/10 py-1 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              View Calendar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function Sidebar() {
  const location = useLocation()
  const isProductsActive = location.pathname.startsWith('/products')
  const [productsOpen, setProductsOpen] = useState(isProductsActive)

  function renderNavItem(item: NavItem) {
    if (item.children) {
      return (
        <li key={item.name}>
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
                'h-4 w-4 transition-transform text-stone',
                productsOpen && 'rotate-180'
              )}
            />
          </button>
          {productsOpen && (
            <ul className="mt-0.5 space-y-0.5 pl-9">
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
            </ul>
          )}
        </li>
      )
    }

    return (
      <li key={item.name}>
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
      </li>
    )
  }

  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-border bg-background px-4 pb-4">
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
                <ul role="list" className="space-y-0.5">
                  {section.items.map(renderNavItem)}
                </ul>
              </li>
            ))}
            <li className="pt-4 border-t border-border mt-4">
              <TodayWidget />
            </li>
            <li>
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? 'bg-brand-green/10 border border-brand-green/20 text-sidebar-accent-foreground font-medium'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    'group flex gap-x-3.5 rounded-lg px-4 py-2 text-sm'
                  )
                }
              >
                <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
                Settings
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  )
}
