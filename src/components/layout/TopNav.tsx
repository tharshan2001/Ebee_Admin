import { useLocation } from 'react-router-dom'
import { Bell, LogOut, ChevronDown, User } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'

const pageNames: Record<string, string> = {
  '/': 'Dashboard',
  '/agents': 'Agents',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/products': 'Products',
  '/products/categories': 'Categories',
  '/delivery': 'Delivery',
  '/commissions': 'Commissions',
  '/reports': 'Reports',
}

export default function TopNav() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const currentPage = pageNames[location.pathname] || ''

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  const userInitial = user?.name?.charAt(0).toUpperCase() || 'A'
  const userName = user?.name || 'Admin'

  return (
    <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-border bg-card px-4 sm:gap-x-6 sm:px-6 lg:px-8">
      <div className="flex flex-1 items-center gap-x-4 self-stretch lg:gap-x-6">
        <h1 className="text-lg font-semibold text-foreground">{currentPage}</h1>
        <div className="ml-auto flex items-center gap-x-4 lg:gap-x-6">
          <div>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-x-4 outline-none">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                    {userInitial}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden lg:flex lg:items-center">
                  <span className="text-sm leading-6 text-foreground">
                    {userName}
                  </span>
                  <ChevronDown className="ml-1 h-4 w-4 text-muted-foreground" />
                </span>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-2 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="h-4 w-4" />
                    <span>{user?.email}</span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-primary">{user?.role}</div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={handleLogout}
                  className="gap-2 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden lg:block lg:h-6 lg:w-px lg:bg-border" />

          <button
            type="button"
            className="-m-2.5 p-2.5 text-muted-foreground hover:text-foreground"
          >
            <span className="sr-only">View notifications</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
