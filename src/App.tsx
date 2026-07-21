import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { cn } from './lib/utils'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { useAuthStore } from './stores/authStore'
import api from './services/api'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import ErrorBoundary from '@/components/ErrorBoundary'
import Sidebar from './components/layout/Sidebar'
import NotificationBell from './components/layout/NotificationBell'
import RoleGuard from './components/layout/RoleGuard'
import { AnimatedPage } from './components/layout/AnimatedPage'
import { TourProvider } from '@/contexts/TourContext'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Agents = lazy(() => import('./pages/Agents'))
const AgentDetailPage = lazy(() => import('./pages/AgentDetailPage'))
const AgentEditPage = lazy(() => import('./pages/AgentEditPage'))
const Orders = lazy(() => import('./pages/Orders'))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'))
const Customers = lazy(() => import('./pages/Customers'))
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'))
const Delivery = lazy(() => import('./pages/Delivery'))
const Commissions = lazy(() => import('./pages/Commissions'))
const Settings = lazy(() => import('./pages/Settings'))
const Calendar = lazy(() => import('./pages/Calendar'))
const ProductList = lazy(() => import('./pages/ProductList'))
const ProductForm = lazy(() => import('./pages/ProductForm'))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'))
const Categories = lazy(() => import('./pages/Categories'))
const Messaging = lazy(() => import('./pages/Messaging'))
const QuickOrder = lazy(() => import('./pages/QuickOrder'))
const CreateOrderPage = lazy(() => import('./pages/CreateOrderPage'))
const Drivers = lazy(() => import('./pages/Drivers'))
const Expenses = lazy(() => import('./pages/Expenses'))
const DatabaseBackup = lazy(() => import('./pages/DatabaseBackup'))
const CustomerDues = lazy(() => import('./pages/CustomerDues'))
const AgentApplications = lazy(() => import('./pages/AgentApplications'))
const AdminManagement = lazy(() => import('./pages/AdminManagement'))
const CommissionConfig = lazy(() => import('./pages/CommissionConfig'))
const IpWhitelist = lazy(() => import('./pages/IpWhitelist'))
const Tracking = lazy(() => import('./pages/Tracking'))
const Combos = lazy(() => import('./pages/Combos'))
const Suppliers = lazy(() => import('./pages/Suppliers'))
const PurchaseOrders = lazy(() => import('./pages/PurchaseOrders'))
const PurchaseOrderNew = lazy(() => import('./pages/PurchaseOrderNew'))
const PurchaseOrderDetail = lazy(() => import('./pages/PurchaseOrderDetail'))
const Login = lazy(() => import('./pages/Login'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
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

    api.get('/users/me').then(() => {
      sessionStorage.setItem('av', '1');
      setVerifying(false);
    }).catch(() => {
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
  '/orders/new': 'New Order',
  '/products': 'Products',
  '/categories': 'Categories',
  '/combos': 'Combos',
  '/calendar': 'Calendar',
  '/expenses': 'Expenses',
  '/delivery': 'Delivery',
  '/tracking': 'Live Tracking',
  '/drivers': 'Drivers',
  '/commissions': 'Commissions',
  '/messaging': 'Messaging',
  '/settings': 'Settings',
  '/admin/users': 'Admin Management',
  '/admin/ip-whitelist': 'IP Whitelist',
  '/admin/commission-config': 'Commission Config',
  '/database-backup': 'Database Backup',
  '/suppliers': 'Suppliers',
  '/purchase-orders': 'Purchase Orders',
  '/purchase-orders/new': 'New Purchase Order',
  '/customer-dues': 'Customer Dues',
}

const pageSubtitles: Record<string, string> = {
  '/': 'Overview of your business',
  '/agents': 'Manage your sales agents',
  '/customers': 'View and manage customers',
  '/orders': 'Track customer orders and status',
  '/orders/new': 'Search products, assign customer, place order',
  '/products': 'Manage your product catalog',
  '/categories': 'Organize products by categories',
  '/combos': 'Manage product bundles and combo offers',
  '/calendar': 'Schedule events and reminders',
  '/expenses': 'Manage expense submissions and approvals',
  '/delivery': 'Assign and track deliveries',
  '/tracking': 'Live driver locations on map',
  '/drivers': 'Manage driver profiles and availability',
  '/commissions': 'Track agent commissions and payouts',
  '/messaging': 'Send broadcasts to agents and customers',
  '/settings': 'Account and system settings',
  '/admin/users': 'Create and manage admin users',
  '/admin/ip-whitelist': 'Manage IP whitelist for admin access',
  '/admin/commission-config': 'Configure default commission rate',
  '/database-backup': 'Back up and restore your database',
  '/suppliers': 'Manage suppliers and vendor information',
  '/purchase-orders': 'Create and manage purchase orders',
  '/purchase-orders/new': 'Create a new purchase order',
  '/customer-dues': 'Customers with outstanding balances',
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const currentPage = pageNames[location.pathname] || pageNames[Object.keys(pageNames).find(k => location.pathname.startsWith(k + '/')) as string] || ''
  const currentSubtitle = pageSubtitles[location.pathname] || pageSubtitles[Object.keys(pageSubtitles).find(k => location.pathname.startsWith(k + '/')) as string] || ''
  const [collapsed, setCollapsed] = useState(true)

  useEffect(() => {
    setCollapsed(true)
  }, [location.pathname])

  return (
    <div className="h-screen overflow-hidden">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-foreground focus:text-background focus:rounded-md focus:outline-none">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed(prev => !prev)} />
      <div className={cn('h-full flex flex-col min-h-0 transition-all duration-[400ms]', collapsed ? 'lg:ml-20' : 'lg:ml-[260px]')}>
        <header className="h-14 shrink-0 bg-white/70 backdrop-blur-xl border-b border-white/20 shadow-sm flex items-center px-6 sm:px-8 lg:pl-10">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-semibold text-foreground leading-tight">{currentPage}</h1>
            {currentSubtitle && (
              <p className="text-xs text-muted-foreground leading-tight mt-0.5">{currentSubtitle}</p>
            )}
          </div>
          <NotificationBell />
        </header>
        <main id="main-content" className="flex-1 flex flex-col min-h-0 lg:pl-8 px-4 sm:px-6 py-8 lg:pr-8" role="main" aria-label="Page content">
          <div aria-live="polite" aria-atomic="true" className="sr-only" />
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center" role="status" aria-label="Loading page">
              <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
            </div>
          }>
            <AnimatePresence mode="wait">
              <AnimatedPage key={location.pathname}>{children}</AnimatedPage>
            </AnimatePresence>
          </Suspense>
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
          <ErrorBoundary>
            <MotionConfig reducedMotion="user">
          <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-background">
              <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
            </div>
          }>
            <TourProvider>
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
              path="/agents/:id/edit"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <AgentEditPage />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/agents/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <AgentDetailPage />
                    </RoleGuard>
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
              path="/orders/new"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <CreateOrderPage />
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
              path="/orders/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <OrderDetailPage />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/quick"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <QuickOrder />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customers/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <CustomerDetailPage />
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
              path="/tracking"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <Tracking />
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
              path="/products/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductDetailPage />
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
              path="/combos"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <Combos />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/suppliers"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <Suppliers />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase-orders"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <PurchaseOrders />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase-orders/new"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <PurchaseOrderNew />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase-orders/:id"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}>
                      <PurchaseOrderDetail />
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
              path="/customer-dues"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                      <CustomerDues />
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
            </TourProvider>
          </Suspense>
            </MotionConfig>
          <Toaster />
        </ErrorBoundary>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  )
}

export default App
