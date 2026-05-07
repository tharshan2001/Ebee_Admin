import { Bell, Search, LogOut, ChevronDown, User } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'

export default function TopNav() {
  const { user, logout } = useAuth()
  const [showDropdown, setShowDropdown] = useState(false)

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  const userInitial = user?.name?.charAt(0).toUpperCase() || 'A'
  const userName = user?.name || 'Admin'

  return (
    <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-[#e5e7eb] bg-white px-4 sm:gap-x-6 sm:px-6 lg:px-8">
      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
        <form className="relative flex flex-1" action="#" method="GET">
          <label htmlFor="search-field" className="sr-only">
            Search
          </label>
          <Search
            className="pointer-events-none absolute inset-y-0 left-0 h-full w-5 text-[#6b7280]"
            aria-hidden="true"
          />
          <input
            id="search-field"
            className="block h-full w-full border-0 py-0 pl-8 pr-0 text-[#1a1a1a] placeholder:text-[#9ca3af] focus:ring-0 focus:outline-none sm:text-sm font-[400]"
            placeholder="Search orders, agents, reports..."
            type="search"
            name="search"
          />
        </form>
        <div className="flex items-center gap-x-4 lg:gap-x-6">
          <button
            type="button"
            className="-m-2.5 p-2.5 text-[#6b7280] hover:text-[#1a1a1a]"
          >
            <span className="sr-only">View notifications</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
          </button>

          <div className="hidden lg:block lg:h-6 lg:w-px lg:bg-[#e5e7eb]" />
          <div className="relative">
            <button
              type="button"
              className="flex items-center gap-x-4"
              onClick={() => setShowDropdown(!showDropdown)}
            >
              <div className="h-8 w-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white text-sm font-[400]">
                {userInitial}
              </div>
              <span className="hidden lg:flex lg:items-center">
                <span className="text-sm font-[400] leading-6 text-[#1a1a1a]">
                  {userName}
                </span>
                <ChevronDown className="ml-1 h-4 w-4 text-[#6b7280]" />
              </span>
            </button>

            {showDropdown && (
              <div className="absolute right-0 mt-2 w-48 rounded-md bg-white py-1 shadow-lg ring-1 ring-black ring-opacity-5">
                <div className="px-4 py-2 text-sm text-[#6b7280] border-b">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    <span>{user?.email}</span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-[#3b82f6]">{user?.role}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 px-4 py-2 text-sm text-[#ef4444] hover:bg-[#fef2f2]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
