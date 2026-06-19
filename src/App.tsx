import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import Sidebar from './components/layout/Sidebar'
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
import Categories from './pages/Categories'
import Messaging from './pages/Messaging'
import Drivers from './pages/Drivers'
import Expenses from './pages/Expenses'
import DatabaseBackup from './pages/DatabaseBackup'
import AgentApplications from './pages/AgentApplications'
import AdminManagement from './pages/AdminManagement'
import CommissionConfig from './pages/CommissionConfig'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import VerifyOtp from './pages/VerifyOtp'
import ResetPassword from './pages/ResetPassword'
import './index.css'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  return (
    <div className="h-screen overflow-hidden">
      <Sidebar />
      <div className="lg:ml-20 h-full flex flex-col min-h-0">
        <header className="h-10 shrink-0 bg-brand-green/10 border-b border-brand-green-deep" />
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
                      <ProductList />
                    </RoleGuard>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/products/categories"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
                      <Categories />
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
                    <RoleGuard allowedRoles={['ADMIN', 'AGENT', 'DRIVER']}>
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
