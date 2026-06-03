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
  ContactRound,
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
  { name: 'Customers', href: '/customers', icon: ContactRound },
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
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-border bg-card px-6 pb-4">
        <div className="flex h-16 shrink-0 items-center border-b border-border">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Ebee Portal
          </h1>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-7">
            <li>
              <ul role="list" className="-mx-2 space-y-1">
                {navigation.map((item) => {
                  if ('children' in item) {
                    return (
                      <li key={item.name}>
                        <button
                          onClick={() => setProductsOpen(!productsOpen)}
                          className={cn(
                            isProductsActive && !productsOpen
                              ? 'bg-primary/10 text-primary border-l-2 border-primary'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            'group flex w-full items-center gap-x-3 rounded-[6px] p-2 text-sm'
                          )}
                        >
                          <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span className="flex-1 text-left">{item.name}</span>
                          <ChevronDown
                            className={cn(
                              'h-4 w-4 transition-transform',
                              productsOpen && 'rotate-180'
                            )}
                          />
                        </button>
                        {productsOpen && (
                          <ul className="mt-1 space-y-0.5 pl-8">
                            {item.children.map((child) => (
                              <li key={child.name}>
                                <NavLink
                                  to={child.href}
                                  end
                                  className={({ isActive }) =>
                                    cn(
                                      isActive
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                      'group flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 text-sm'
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
                              ? 'bg-primary/10 text-primary border-l-2 border-primary'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            'group flex gap-x-3 rounded-[6px] p-2 text-sm'
                          )
                        }
                      >
                        <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                        {item.name}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </li>
            <li className="mt-auto">
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? 'bg-primary/10 text-primary border-l-2 border-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    'group -mx-2 flex gap-x-3 rounded-[6px] p-2 text-sm'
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
