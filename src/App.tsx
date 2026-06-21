import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { useAuthStore } from './stores/authStore'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import Sidebar from './components/layout/Sidebar'
import NotificationBell from './components/layout/NotificationBell'
import RoleGuard from './components/layout/RoleGuard'
import { AnimatedPage } from './components/layout/AnimatedPage'
import Dashboard from './pages/Dashboard'
import Agents from './pages/Agents'
import Orders from './pages/Orders'
import Customers from './pages/Customers'
import Delivery from './pages/Delivery'
import Commissions from './pages/Commissions'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Calendar from './pages/Calendar'
import ProductList from './pages/ProductList'
import ProductForm from './pages/ProductForm'
import ProductDetails from './pages/ProductDetails'
import Categories from './pages/Categories'
import Messaging from './pages/Messaging'
import Drivers from './pages/Drivers'
import Expenses from './pages/Expenses'
import DatabaseBackup from './pages/DatabaseBackup'
import AgentApplications from './pages/AgentApplications'
import AdminManagement from './pages/AdminManagement'
import CommissionConfig from './pages/CommissionConfig'
import IpWhitelist from './pages/IpWhitelist'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import VerifyOtp from './pages/VerifyOtp'
import ResetPassword from './pages/ResetPassword'
import './index.css'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [verifying, setVerifying] = useState(() =>
    isAuthenticated && !sessionStorage.getItem('av')
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setVerifying(false); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    if (sessionStorage.getItem('av')) {
      setVerifying(false);
      return;
    }

    const w = window as unknown as Record<string, unknown>
    const token = w.__AUTH_TOKEN__ as string;
    fetch('/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    }).then((res) => {
      if (!res.ok) {
        w.__AUTH_TOKEN__ = null;
        w.__AUTH_ROLE__ = null;
        localStorage.removeItem('auth-storage');
        useAuthStore.setState({ user: null, token: null, isAuthenticated: false, error: null });
      } else {
        sessionStorage.setItem('av', '1');
      }
      setVerifying(false);
    }).catch(() => {
      w.__AUTH_TOKEN__ = null;
      w.__AUTH_ROLE__ = null;
      localStorage.removeItem('auth-storage');
      useAuthStore.setState({ user: null, token: null, isAuthenticated: false, error: null });
      setVerifying(false);
    });
  }, [isAuthenticated]);

  if (isLoading || verifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

const pageNames: Record<string, string> = {
  '/': 'Dashboard',
  '/agents': 'Agents',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/products': 'Products',
  '/categories': 'Categories',
  '/calendar': 'Calendar',
  '/expenses': 'Expenses',
  '/delivery': 'Delivery',
  '/drivers': 'Drivers',
  '/commissions': 'Commissions',
  '/reports': 'Reports',
  '/messaging': 'Messaging',
  '/settings': 'Settings',
  '/admin/users': 'Admin Management',
  '/admin/ip-whitelist': 'IP Whitelist',
  '/admin/commission-config': 'Commission Config',
  '/database-backup': 'Database Backup',
}

const pageSubtitles: Record<string, string> = {
  '/': 'Overview of your business',
  '/agents': 'Manage your sales agents',
  '/customers': 'View and manage customers',
  '/orders': 'Track customer orders and status',
  '/products': 'Manage your product catalog',
  '/categories': 'Organize products by categories',
  '/calendar': 'Schedule events and reminders',
  '/expenses': 'Manage expense submissions and approvals',
  '/delivery': 'Assign and track deliveries',
  '/drivers': 'Manage driver profiles and availability',
  '/commissions': 'Track agent commissions and payouts',
  '/reports': 'Business analytics and reports',
  '/messaging': 'Send broadcasts to agents and customers',
  '/settings': 'Account and system settings',
  '/admin/users': 'Create and manage admin users',
  '/admin/ip-whitelist': 'Manage IP whitelist for admin access',
  '/admin/commission-config': 'Configure default commission rate',
  '/database-backup': 'Back up and restore your database',
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const currentPage = pageNames[location.pathname] || pageNames[Object.keys(pageNames).find(k => location.pathname.startsWith(k + '/')) as string] || ''
  const currentSubtitle = pageSubtitles[location.pathname] || pageSubtitles[Object.keys(pageSubtitles).find(k => location.pathname.startsWith(k + '/')) as string] || ''
  return (
    <div className="h-screen overflow-hidden">
      <Sidebar />
      <div className="lg:ml-20 h-full flex flex-col min-h-0">
        <header className="h-14 shrink-0 bg-white/70 backdrop-blur-xl border-b border-white/20 shadow-sm flex items-center px-6 sm:px-8 lg:pl-10">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-semibold text-foreground leading-tight">{currentPage}</h1>
            {currentSubtitle && (
              <p className="text-xs text-muted-foreground leading-tight mt-0.5">{currentSubtitle}</p>
            )}
          </div>
          <NotificationBell />
        </header>
        <main className="flex-1 flex flex-col min-h-0 lg:pl-8 px-4 sm:px-6 py-8 lg:pr-8">
          <AnimatePresence mode="wait">
            <AnimatedPage key={location.pathname}>{children}</AnimatedPage>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <TooltipProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <Dashboard />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/agents"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Agents />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Orders />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customers"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Customers />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/delivery"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Delivery />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/commissions"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Commissions />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/commissions/:agentId"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Commissions />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Expenses />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Reports />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/calendar"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Calendar />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Settings />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/products"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductList />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/products/new"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductForm />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/products/:productId/edit"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductForm />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/categories"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Categories />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/products/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductDetails />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/messaging"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Messaging />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/drivers"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Drivers />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent-applications"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <AgentApplications />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/database-backup"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <DatabaseBackup />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <AdminManagement />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ip-whitelist"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <IpWhitelist />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/commission-config"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <CommissionConfig />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
          </Routes>
          <Toaster />
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  )
}

export default App
