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

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  {
    name: 'Products',
    icon: Package,
    children: [
      { name: 'All Products', href: '/products', icon: Package },
      { name: 'Categories', href: '/products/categories', icon: Tags },
    ],
  },
  { name: 'Customers', href: '/customers', icon: UserCheck },
  { name: 'Agents', href: '/agents', icon: Users },
  { name: 'Orders', href: '/orders', icon: ShoppingCart },
  { name: 'Delivery', href: '/delivery', icon: Truck },
  { name: 'Commissions', href: '/commissions', icon: DollarSign },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
]

export default function Sidebar() {
  const location = useLocation()
  const isProductsActive = location.pathname.startsWith('/products')
  const [productsOpen, setProductsOpen] = useState(isProductsActive)

  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-56 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-border bg-background px-4 pb-4">
        <div className="flex h-14 shrink-0 items-center border-b border-border">
          <h1 className="text-base font-semibold text-foreground">
            Ebee Portal
          </h1>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-1">
            <li>
              <ul role="list" className="space-y-0.5">
                {navigation.map((item) => {
                  if ('children' in item) {
                    return (
                      <li key={item.name}>
                        <button
                          onClick={() => setProductsOpen(!productsOpen)}
                          className={cn(
                            isProductsActive && !productsOpen
                              ? 'bg-surface text-ink font-medium'
                              : 'text-steel hover:bg-surface hover:text-ink',
                            'group flex w-full items-center gap-x-3 rounded-md px-3 py-1.5 text-sm'
                          )}
                        >
                          <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="flex-1 text-left">{item.name}</span>
                          <ChevronDown
                            className={cn(
                              'h-3.5 w-3.5 transition-transform text-stone',
                              productsOpen && 'rotate-180'
                            )}
                          />
                        </button>
                        {productsOpen && (
                          <ul className="mt-0.5 space-y-0.5 pl-8">
                            {item.children.map((child) => (
                              <li key={child.name}>
                                <NavLink
                                  to={child.href}
                                  end
                                  className={({ isActive }) =>
                                    cn(
                                      isActive
                                        ? 'bg-surface text-ink font-medium'
                                        : 'text-steel hover:bg-surface hover:text-ink',
                                      'group flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm'
                                    )
                                  }
                                >
                                  <child.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                              ? 'bg-surface text-ink font-medium'
                              : 'text-steel hover:bg-surface hover:text-ink',
                            'group flex gap-x-3 rounded-md px-3 py-1.5 text-sm'
                          )
                        }
                      >
                        <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {item.name}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </li>
            <li className="mt-auto pt-4">
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? 'bg-surface text-ink font-medium'
                      : 'text-steel hover:bg-surface hover:text-ink',
                    'group -mx-0 flex gap-x-3 rounded-md px-3 py-1.5 text-sm'
                  )
                }
              >
                <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                Settings
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  )
}
