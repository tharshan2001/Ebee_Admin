import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Truck,
  DollarSign,
  BarChart3,
  Package,
  UserCheck,
  Settings,
  Tags,
  ChevronDown,
} from 'lucide-react'
import { cn } from '../../lib/utils'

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
    name: 'Management',
    items: [
      { name: 'Customers', href: '/customers', icon: UserCheck },
      { name: 'Agents', href: '/agents', icon: Users },
      { name: 'Orders', href: '/orders', icon: ShoppingCart },
      { name: 'Delivery', href: '/delivery', icon: Truck },
    ],
  },
  {
    name: 'Finance',
    items: [
      { name: 'Commissions', href: '/commissions', icon: DollarSign },
      { name: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
]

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
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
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
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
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
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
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
        <div className="flex h-14 shrink-0 items-center border-b border-border">
          <h1 className="text-lg font-semibold text-foreground">
            Ebee Portal
          </h1>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-1">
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
            <li className="mt-auto pt-4">
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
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
