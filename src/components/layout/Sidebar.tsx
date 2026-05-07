import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Truck,
  DollarSign,
  BarChart3,
  Package,
  Settings
} from 'lucide-react'
import { cn } from '../../lib/utils'

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Products', href: '/products', icon: Package },
  { name: 'Agents', href: '/agents', icon: Users },
  { name: 'Orders', href: '/orders', icon: ShoppingCart },
  { name: 'Delivery', href: '/delivery', icon: Truck },
  { name: 'Commissions', href: '/commissions', icon: DollarSign },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
]

export default function Sidebar() {
  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-[#e5e7eb] bg-white px-6 pb-4">
        <div className="flex h-16 shrink-0 items-center border-b border-[#e5e7eb]">
          <h1 className="text-xl font-[300] tracking-[-0.64px] text-[#1a1a1a] text-heading">
            Ebee Portal
          </h1>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-7">
            <li>
              <ul role="list" className="-mx-2 space-y-1">
                {navigation.map((item) => (
                  <li key={item.name}>
                    <NavLink
                      to={item.href}
                      end={item.href === '/'}
                      className={({ isActive }) =>
                        cn(
                          isActive
                            ? 'bg-[#dbeafe] text-[#3b82f6] border-l-2 border-[#3b82f6]'
                            : 'text-[#6b7280] hover:bg-[#f9fafb] hover:text-[#1a1a1a]',
                          'group flex gap-x-3 rounded-[6px] p-2 text-caption'
                        )
                      }
                    >
                      <item.icon
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      {item.name}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
            <li className="mt-auto">
                <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? 'bg-[#dbeafe] text-[#3b82f6] border-l-2 border-[#3b82f6]'
                      : 'text-[#6b7280] hover:bg-[#f9fafb] hover:text-[#1a1a1a]',
                    'group -mx-2 flex gap-x-3 rounded-[6px] p-2 text-caption'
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
