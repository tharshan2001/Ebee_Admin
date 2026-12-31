import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, Outlet } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { AuthProvider } from './contexts/AuthContext'
import { useAuthStore } from './stores/authStore'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { OfflineGate } from '@/components/layout/OfflineGate'
import { SoundProvider } from '@/components/sound/SoundProvider'
import SoundToggle from '@/components/layout/SoundToggle'
import { ShopPage } from '@/components/shop/ShopPage'
import ErrorBoundary from '@/components/ErrorBoundary'
import Sidebar from './components/layout/Sidebar'
import { useSidebarPinned } from './lib/sidebarPin'
import NotificationBell from './components/layout/NotificationBell'
import MrBuzz from './components/assistant/MrBuzz'
import RoleGuard from './components/layout/RoleGuard'
import ProtectedRoute from './components/layout/ProtectedRoute'
import { AnimatedPage } from './components/layout/AnimatedPage'
import { PageLoadAlert } from './components/layout/PageLoadAlert'
import { TourProvider } from '@/contexts/TourContext'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Agents = lazy(() => import('./pages/Agents'))
const AgentDetailPage = lazy(() => import('./pages/AgentDetailPage'))
const AgentEditPage = lazy(() => import('./pages/AgentEditPage'))
const Orders = lazy(() => import('./pages/Orders'))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'))
const Customers = lazy(() => import('./pages/Customers'))
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'))
const CustomerOrdersPage = lazy(() => import('./pages/CustomerOrdersPage'))
const Delivery = lazy(() => import('./pages/Delivery'))
const Commissions = lazy(() => import('./pages/Commissions'))
const Settings = lazy(() => import('./pages/Settings'))
const Calendar = lazy(() => import('./pages/Calendar'))
const ProductList = lazy(() => import('./pages/ProductList'))
const ProductForm = lazy(() => import('./pages/ProductForm'))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'))
const ProductStockHistory = lazy(() => import('./pages/ProductStockHistory'))
const ProductCostLayers = lazy(() => import('./pages/ProductCostLayers'))
const Categories = lazy(() => import('./pages/Categories'))
const Brands = lazy(() => import('./pages/Brands'))
const OnlineShop = lazy(() => import('./pages/OnlineShop'))
const ShopDeliveryFees = lazy(() => import('./pages/shop/DeliveryFees'))
const ShopVouchers = lazy(() => import('./pages/shop/Vouchers'))
const ShopBanners = lazy(() => import('./pages/shop/Banners'))
const ShopReviews = lazy(() => import('./pages/shop/Reviews'))
const Messaging = lazy(() => import('./pages/Messaging'))
const Inbox = lazy(() => import('./pages/Inbox'))
const QuickOrder = lazy(() => import('./pages/QuickOrder'))
const Drivers = lazy(() => import('./pages/Drivers'))
const DriverDetailPage = lazy(() => import('./pages/DriverDetailPage'))
const Expenses = lazy(() => import('./pages/Expenses'))
const DatabaseBackup = lazy(() => import('./pages/DatabaseBackup'))
const CustomerMoney = lazy(() => import('./pages/CustomerMoney'))
const SupplierDues = lazy(() => import('./pages/SupplierDues'))
const AgentApplications = lazy(() => import('./pages/AgentApplications'))
const AdminManagement = lazy(() => import('./pages/AdminManagement'))
const CommissionConfig = lazy(() => import('./pages/CommissionConfig'))
const IpWhitelist = lazy(() => import('./pages/IpWhitelist'))
const Activity = lazy(() => import('./pages/Activity'))
const Tracking = lazy(() => import('./pages/Tracking'))
const Combos = lazy(() => import('./pages/Combos'))
const ComboFormPage = lazy(() => import('./pages/ComboFormPage'))
const ComboDetailPage = lazy(() => import('./pages/ComboDetailPage'))
const Units = lazy(() => import('./pages/Units'))
const VariationTemplates = lazy(() => import('./pages/VariationTemplates'))
const Trips = lazy(() => import('./pages/Trips'))
const TripDetail = lazy(() => import('./pages/TripDetail'))
const AssignOrdersPage = lazy(() => import('./pages/AssignOrdersPage'))
const PlanTripPage = lazy(() => import('./pages/PlanTripPage'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Accounting = lazy(() => import('./pages/Accounting'))
const Ledgers = lazy(() => import('./pages/Ledgers'))
const BalanceCheck = lazy(() => import('./pages/BalanceCheck'))
const Pricing = lazy(() => import('./pages/Pricing'))
const ImportPage = lazy(() => import('./pages/ImportPage'))
const Stock = lazy(() => import('./pages/Stock'))
const StockControl = lazy(() => import('./pages/StockControl'))
const Locations = lazy(() => import('./pages/Locations'))
const StockTransfers = lazy(() => import('./pages/StockTransfers'))
const ProductionRuns = lazy(() => import('./pages/ProductionRuns'))
const ProductionRunNew = lazy(() => import('./pages/ProductionRunNew'))
const Recipes = lazy(() => import('./pages/Recipes'))
const StockAdjustments = lazy(() => import('./pages/StockAdjustments'))
const StockAdjustmentNew = lazy(() => import('./pages/StockAdjustmentNew'))
const VatSettings = lazy(() => import('./pages/VatSettings'))
const BankAccounts = lazy(() => import('./pages/BankAccounts'))
const FinanceOverview = lazy(() => import('./pages/FinanceOverview'))
const FinancialStatements = lazy(() => import('./pages/FinancialStatements'))
const Suppliers = lazy(() => import('./pages/Suppliers'))
const PurchaseOrders = lazy(() => import('./pages/PurchaseOrders'))
const PurchaseOrderNew = lazy(() => import('./pages/PurchaseOrderNew'))
const PurchaseOrderDetail = lazy(() => import('./pages/PurchaseOrderDetail'))
const Login = lazy(() => import('./pages/Login'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))

/** The pages people open the app on. Their files load while the session is being renewed, not after it. */
const OPENED_FIRST: Record<string, () => Promise<unknown>> = {
  '/': () => import('./pages/Dashboard'),
  '/orders': () => import('./pages/Orders'),
  '/orders/quick': () => import('./pages/QuickOrder'),
  '/products': () => import('./pages/ProductList'),
  '/customers': () => import('./pages/Customers'),
  '/delivery': () => import('./pages/Delivery'),
}
// A failure here shows up again, and is handled, when the page itself is drawn.
if (useAuthStore.getState().isAuthenticated) OPENED_FIRST[window.location.pathname]?.().catch(() => {})
import './index.css'

const pageNames: Record<string, string> = {
  '/': 'Dashboard',
  '/agents': 'Agents',
  '/agent-applications': 'Agent applications',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/orders/quick': 'New Order',
  '/products': 'Products',
  '/products/new': 'Create Product',
  '/categories': 'Categories',
  '/brands': 'Brands',
  '/online-shop/delivery-fees': 'Delivery fees',
  '/online-shop/vouchers': 'Vouchers',
  '/online-shop/banners': 'Banners',
  '/online-shop/reviews': 'Reviews',
  '/combos': 'Combos',
  '/combos/new': 'New Combo',
  '/units': 'Units',
  '/variation-templates': 'Variation templates',
  '/pricing': 'Pricing',
  '/stock': 'Stock on hand',
  '/products/import': 'Import products',
  '/stock/import': 'Import opening stock',
  '/customers/import': 'Import customers',
  '/suppliers/import': 'Import suppliers',
  '/stock-control': 'Expiry',
  '/locations': 'Locations',
  '/stock-adjustments': 'Stock adjustments',
  '/stock-adjustments/new': 'New stock adjustment',
  '/stock-transfers': 'Stock Transfers',
  '/production': 'Production',
  '/production/new': 'New production run',
  '/production/recipes': 'Recipes',
  '/accounting': 'Accounting',
  '/accounting/ledgers': 'Ledgers',
  '/accounting/checks': 'Balance Check',
  '/finance/vat': 'VAT',
  '/finance': 'Finance',
  '/finance/accounts': 'Bank & Cash',
  '/finance/statements': 'Financial Statements',
  '/calendar': 'Calendar',
  '/expenses': 'Expenses',
  '/delivery': 'Delivery',
  '/tracking': 'Live Tracking',
  '/trips': 'Trips',
  '/trips/new': 'Plan a trip',
  '/drivers': 'Drivers',
  '/commissions': 'Commissions',
  '/messaging': 'Broadcasts',
  '/inbox': 'Inbox',
  '/outbox': 'Outbox',
  '/outbox/system': 'System mail',
  '/settings': 'Settings',
  '/admin/users': 'Admin Management',
  '/admin/ip-whitelist': 'IP Whitelist',
  '/activity': 'Activity',
  '/admin/commission-config': 'Commission Config',
  '/database-backup': 'Database Backup',
  '/suppliers': 'Suppliers',
  '/purchase-orders': 'Purchase orders',
  '/purchase-orders/new': 'New purchase order',
  '/customer-money': 'Customer Balances',
  '/supplier-dues': 'Supplier Dues',
  '/customer-orders': 'Customer Orders',
}

const pageSubtitles: Record<string, string> = {
  '/': 'Overview of your business',
  '/agents': 'Manage your sales agents',
  '/agent-applications': 'People who applied to become agents',
  '/customers': 'View and manage customers',
  '/orders': 'Track customer orders and status',
  '/orders/quick': 'Who it is for, what they want, how they pay',
  '/products': 'What you sell, with stock and price',
  '/products/new': 'Add a product to your catalog',
  '/categories': 'Organize products by categories',
  '/brands': 'Keep the list of brands your products use',
  '/online-shop/delivery-fees': 'Added to online orders. A district left at 0 is free.',
  '/online-shop/vouchers': 'Codes customers type in the cart for money off.',
  '/online-shop/banners': 'The pictures and messages at the top of the shop.',
  '/online-shop/reviews': 'What buyers said. Hide one to take it off the shop.',
  '/combos': 'Manage product bundles and combo offers',
  '/combos/new': 'Bundle products into one sellable combo',
  '/units': 'Units of measure for products and stock',
  '/variation-templates': 'Sets of values such as sizes and colours for variable products',
  '/pricing': 'Price groups, group prices and packs',
  '/products/import': 'Add or update many products from a file',
  '/stock/import': 'Load the stock you already have from a file',
  '/customers/import': 'Add or update many customers from a file',
  '/suppliers/import': 'Add many suppliers from a file',
  '/stock': 'What you have on hand, by location',
  '/stock-control': 'Expiring stock, write-offs and batch recall',
  '/locations': 'Stock locations, stock per location and agents’ locations',
  '/stock-transfers': 'Move stock between locations',
  '/production': 'What was made, from what, and what it cost',
  '/production/new': 'Take ingredients from stock and add the finished goods',
  '/production/recipes': 'How each finished product is made',
  '/stock-adjustments': 'Write off, correct or recount stock, with the reason on record',
  '/stock-adjustments/new': 'Record stock that was lost, damaged, expired or recounted',
  '/accounting': 'Manage accounting periods and status',
  '/accounting/ledgers': 'Customer, supplier and agent ledgers',
  '/accounting/checks': 'Do ledger, orders and stored balances agree?',
  '/finance/vat': 'VAT registration, rates and VAT return',
  '/finance': 'Overview of money in, money out and the books',
  '/finance/accounts': 'Bank and cash accounts, transfers and opening balances',
  '/finance/statements': 'Balance sheet and cash flow',
  '/calendar': 'Schedule events and reminders',
  '/expenses': 'Manage expense submissions and approvals',
  '/delivery': 'Assign and track deliveries',
  '/tracking': 'Where each driver is now',
  '/trips': 'What each trip needs next',
  '/trips/new': 'Pick a driver and the orders',
  '/drivers': 'Manage driver profiles and availability',
  '/commissions': 'Track agent commissions and payouts',
  '/messaging': 'Messages sent to agents and customers',
  '/inbox': 'Mail sent to info@ebee.lk',
  '/outbox': 'Mail sent from info@ebee.lk',
  '/outbox/system': 'Sign-up, order and alert mail sent by the system, kept for 30 days',
  '/settings': 'Account and system settings',
  '/admin/users': 'Create and manage admin users',
  '/admin/ip-whitelist': 'Manage IP whitelist for admin access',
  '/activity': 'Who did what, and when',
  '/admin/commission-config': 'What agents earn, and when it is ready to pay',
  '/database-backup': 'Back up and restore your database',
  '/suppliers': 'Manage suppliers and vendor information',
  '/purchase-orders': 'What you ordered from suppliers, and what has arrived',
  '/purchase-orders/new': 'Order from a supplier, and receive what has arrived',
  '/customer-money': 'What customers owe us, and what they hold with us',
  '/supplier-dues': 'Suppliers with outstanding balances',
  '/customer-orders': 'View all orders for a customer',
}

function AppLayout() {
  const location = useLocation()
  const [pinned] = useSidebarPinned()
  // The order details panes run to the edges of the window.
  const fullBleed = /^\/orders\/(?!quick$)[^/]+$/.test(location.pathname)
  const editingPurchase = location.pathname === '/purchase-orders/new' && !!(location.state as { purchaseOrder?: unknown } | null)?.purchaseOrder
  const currentPage = editingPurchase ? 'Edit purchase order' : pageNames[location.pathname] || pageNames[Object.keys(pageNames).find(k => location.pathname.startsWith(k + '/')) as string] || ''
  const currentSubtitle = editingPurchase ? '' : pageSubtitles[location.pathname] || pageSubtitles[Object.keys(pageSubtitles).find(k => location.pathname.startsWith(k + '/')) as string] || ''

  useEffect(() => { document.title = currentPage ? `${currentPage} · Ebee` : 'Ebee' }, [currentPage])

  return (
    <div className="h-screen overflow-hidden">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-foreground focus:text-background focus:rounded-md focus:outline-none">Skip to content</a>
      <Sidebar />
      <div className={`h-full flex flex-col min-h-0 transition-[margin] duration-200 ${pinned ? 'lg:ml-[300px]' : 'lg:ml-20'}`}>
        <header className="h-14 shrink-0 bg-white/70 backdrop-blur-xl border-b border-white/20 shadow-sm flex items-center px-6 sm:px-8 lg:pl-10">
          <div className="flex-1 min-w-0">
            <h1 className="type-page-title text-foreground">{currentPage}</h1>
            {currentSubtitle && (
              <p className="text-xs text-muted-foreground leading-tight mt-0.5">{currentSubtitle}</p>
            )}
          </div>
          <MrBuzz />
          <SoundToggle />
          <NotificationBell />
        </header>
        <main id="main-content" className={`flex-1 flex flex-col min-h-0 ${fullBleed ? '' : 'lg:pl-8 px-4 sm:px-6 pt-8 lg:pr-8 [&>div:last-child>:last-child:not(.h-full)]:pb-8'}`} role="main" aria-label="Page content">
          <div aria-live="polite" aria-atomic="true" className="sr-only" />
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center" role="status" aria-label="Loading page">
              <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
            </div>
          }>
            <PageLoadAlert className={fullBleed ? 'm-4' : ''} />
            <AnimatedPage key={location.pathname}><Outlet /></AnimatedPage>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <OfflineGate>
    <SoundProvider>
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
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Dashboard /></RoleGuard>} />
              <Route path="/agents/:id/edit" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><AgentEditPage /></RoleGuard>} />
              <Route path="/agents/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><AgentDetailPage /></RoleGuard>} />
              <Route path="/agents" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Agents /></RoleGuard>} />
              <Route path="/orders/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><OrderDetailPage /></RoleGuard>} />
              <Route path="/orders/quick" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><QuickOrder /></RoleGuard>} />
              <Route path="/orders" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><Orders /></RoleGuard>} />
              <Route path="/customers/:id/orders" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><CustomerOrdersPage /></RoleGuard>} />
              <Route path="/customers/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><CustomerDetailPage /></RoleGuard>} />
              <Route path="/customers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><Customers /></RoleGuard>} />
              <Route path="/delivery" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'DRIVER']}><Delivery /></RoleGuard>} />
              <Route path="/trips/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><PlanTripPage /></RoleGuard>} />
              <Route path="/trips/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'DRIVER']}><TripDetail /></RoleGuard>} />
              <Route path="/trips/:id/assign-orders" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><AssignOrdersPage /></RoleGuard>} />
              <Route path="/trips" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Trips /></RoleGuard>} />
              <Route path="/tracking" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Tracking /></RoleGuard>} />
              <Route path="/commissions/:agentId" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><Commissions /></RoleGuard>} />
              <Route path="/commissions" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT']}><Commissions /></RoleGuard>} />
              <Route path="/expenses" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}><Expenses /></RoleGuard>} />
              <Route path="/calendar" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Calendar /></RoleGuard>} />
              <Route path="/settings" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}><Settings /></RoleGuard>} />
              <Route path="/products/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}><ProductDetailPage /></RoleGuard>} />
              <Route path="/products/:id/stock-history" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductStockHistory /></RoleGuard>} />
              <Route path="/products/:id/cost-layers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductCostLayers /></RoleGuard>} />
              <Route path="/products/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductForm /></RoleGuard>} />
              <Route path="/products/:productId/edit" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductForm /></RoleGuard>} />
              <Route path="/products" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']}><ProductList /></RoleGuard>} />
              <Route path="/categories" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Categories /></RoleGuard>} />
              <Route path="/online-shop" element={<OnlineShop />} />
              <Route path="/online-shop/delivery-fees" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ShopPage><ShopDeliveryFees /></ShopPage></RoleGuard>} />
              <Route path="/online-shop/vouchers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ShopPage><ShopVouchers /></ShopPage></RoleGuard>} />
              <Route path="/online-shop/banners" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ShopPage><ShopBanners /></ShopPage></RoleGuard>} />
              <Route path="/online-shop/reviews" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ShopPage><ShopReviews /></ShopPage></RoleGuard>} />
              <Route path="/brands" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Brands /></RoleGuard>} />
              <Route path="/combos/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ComboFormPage /></RoleGuard>} />
              <Route path="/combos/:comboId/edit" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ComboFormPage /></RoleGuard>} />
              <Route path="/combos/:comboId" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ComboDetailPage /></RoleGuard>} />
              <Route path="/combos" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Combos /></RoleGuard>} />
              <Route path="/units" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Units /></RoleGuard>} />
              <Route path="/variation-templates" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><VariationTemplates /></RoleGuard>} />
              <Route path="/pricing" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Pricing /></RoleGuard>} />
              <Route path="/stock" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Stock /></RoleGuard>} />
              <Route path="/products/import" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ImportPage key="products" type="products" /></RoleGuard>} />
              <Route path="/stock/import" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ImportPage key="opening-stock" type="opening-stock" /></RoleGuard>} />
              <Route path="/customers/import" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ImportPage key="customers" type="customers" /></RoleGuard>} />
              <Route path="/suppliers/import" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ImportPage key="suppliers" type="suppliers" /></RoleGuard>} />
              <Route path="/stock-control" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><StockControl /></RoleGuard>} />
              <Route path="/locations" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Locations /></RoleGuard>} />
              <Route path="/stock-transfers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><StockTransfers /></RoleGuard>} />
              <Route path="/production/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductionRunNew /></RoleGuard>} />
              <Route path="/production/recipes" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Recipes /></RoleGuard>} />
              <Route path="/production" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><ProductionRuns /></RoleGuard>} />
              <Route path="/stock-adjustments/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><StockAdjustmentNew /></RoleGuard>} />
              <Route path="/stock-adjustments" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><StockAdjustments /></RoleGuard>} />
              <Route path="/imports" element={<Navigate to="/products" replace />} />
              <Route path="/accounting" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Accounting /></RoleGuard>} />
              <Route path="/accounting/ledgers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Ledgers /></RoleGuard>} />
              <Route path="/accounting/trial-balance" element={<Navigate to="/accounting/ledgers" replace />} />
              <Route path="/accounting/checks" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><BalanceCheck /></RoleGuard>} />
              <Route path="/accounting/aging" element={<Navigate to="/customer-money?tab=aging" replace />} />
              <Route path="/finance/vat" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><VatSettings /></RoleGuard>} />
              <Route path="/finance" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><FinanceOverview /></RoleGuard>} />
              <Route path="/finance/accounts" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><BankAccounts /></RoleGuard>} />
              <Route path="/finance/statements" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><FinancialStatements /></RoleGuard>} />
              <Route path="/suppliers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Suppliers /></RoleGuard>} />
              <Route path="/purchase-orders/new" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><PurchaseOrderNew /></RoleGuard>} />
              <Route path="/purchase-orders/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><PurchaseOrderDetail /></RoleGuard>} />
              <Route path="/purchase-orders" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><PurchaseOrders /></RoleGuard>} />
              <Route path="/messaging" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Messaging /></RoleGuard>} />
              <Route path="/inbox" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Inbox key="all" /></RoleGuard>} />
              <Route path="/inbox/unread" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Inbox key="unread" unreadOnly /></RoleGuard>} />
              <Route path="/outbox" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Inbox key="sent" box="sent" /></RoleGuard>} />
              <Route path="/outbox/system" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Inbox key="system" box="system" /></RoleGuard>} />
              <Route path="/drivers" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Drivers /></RoleGuard>} />
              <Route path="/drivers/:id" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><DriverDetailPage /></RoleGuard>} />
              <Route path="/customer-money" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><CustomerMoney /></RoleGuard>} />
              <Route path="/customer-dues" element={<Navigate to="/customer-money" replace />} />
              <Route path="/supplier-dues" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><SupplierDues /></RoleGuard>} />
              <Route path="/customer-advance" element={<Navigate to="/customer-money?tab=advances" replace />} />
              <Route path="/agent-applications" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><AgentApplications /></RoleGuard>} />
              <Route path="/database-backup" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><DatabaseBackup /></RoleGuard>} />
              <Route path="/admin/users" element={<RoleGuard allowedRoles={['SUPER_ADMIN']}><AdminManagement /></RoleGuard>} />
              <Route path="/activity" element={<RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}><Activity /></RoleGuard>} />
              <Route path="/admin/ip-whitelist" element={<RoleGuard allowedRoles={['SUPER_ADMIN']}><IpWhitelist /></RoleGuard>} />
              <Route path="/admin/commission-config" element={<RoleGuard allowedRoles={['SUPER_ADMIN']}><CommissionConfig /></RoleGuard>} />
              <Route path="*" element={<NotFound />} />
            </Route>
           </Routes>
            </TourProvider>
          </Suspense>
            </MotionConfig>
          <Toaster />
        </ErrorBoundary>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
    </SoundProvider>
    </OfflineGate>
  )
}

export default App
