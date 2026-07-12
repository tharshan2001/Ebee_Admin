import type { Role } from '@/types'

export interface TourStep {
  id: string
  title: string
  description: string
  highlight?: string
  panelPosition?: 'top' | 'bottom' | 'left' | 'right' | 'center'
}

export interface TourPage {
  path: string
  title: string
  steps: TourStep[]
  roles?: Role[]
}

const fullTour: TourPage[] = [
  {
    path: '/',
    title: 'Dashboard',
    roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    steps: [
      {
        id: 'dashboard-welcome',
        title: 'Welcome to Ebee!',
        description: 'This quick tour will walk you through the key features. Let\'s start with your Dashboard — your command center for the entire business.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Key Metrics',
        description: 'See your total customers, orders, revenue, and pending actions at a glance. Cards update in real time as data changes.',
        highlight: '[data-tour="dashboard-stats"]',
        panelPosition: 'bottom',
      },
      {
        id: 'dashboard-charts',
        title: 'Visual Analytics',
        description: 'Track trends over time with revenue and order charts. Use these to spot growth patterns and seasonal changes.',
        highlight: '[data-tour="dashboard-charts"]',
        panelPosition: 'top',
      },
      {
        id: 'dashboard-recent',
        title: 'Recent Activity',
        description: 'Keep an eye on the latest orders and customer activity. Click any entry to jump straight to the details.',
        highlight: '[data-tour="dashboard-recent"]',
        panelPosition: 'top',
      },
    ],
  },
  {
    path: '/orders',
    title: 'Orders',
    roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER'],
    steps: [
      {
        id: 'orders-list',
        title: 'Order Management',
        description: 'This is your complete order list. Every customer order appears here with its current status, amount, and assigned agent.',
        panelPosition: 'center',
      },
      {
        id: 'orders-filters',
        title: 'Filter & Search',
        description: 'Narrow down orders by status, date range, or customer. Use the search bar to find specific orders instantly.',
        highlight: '[data-tour="orders-filters"]',
        panelPosition: 'bottom',
      },
      {
        id: 'orders-status',
        title: 'Order Statuses',
        description: 'Track each order through its lifecycle: Pending → Confirmed → Processing → Shipped → Delivered. The colored badges make status easy to scan.',
        highlight: '[data-tour="orders-status"]',
        panelPosition: 'top',
      },
      {
        id: 'orders-actions',
        title: 'Take Action',
        description: 'Use the action buttons to update status, assign drivers, print invoices, or cancel orders when needed.',
        highlight: '[data-tour="orders-actions"]',
        panelPosition: 'left',
      },
    ],
  },
  {
    path: '/products',
    title: 'Products',
    roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT'],
    steps: [
      {
        id: 'products-catalog',
        title: 'Product Catalog',
        description: 'Browse your full product catalog. Each card shows the product image, name, price, and stock level at a glance.',
        panelPosition: 'center',
      },
      {
        id: 'products-search',
        title: 'Find Products',
        description: 'Search by name or category to quickly find what you need. The grid updates as you type.',
        highlight: '[data-tour="products-search"]',
        panelPosition: 'bottom',
      },
      {
        id: 'products-actions',
        title: 'Manage Inventory',
        description: 'Edit product details, update stock, or remove listings. Click on any product to view or modify its information.',
        highlight: '[data-tour="products-actions"]',
        panelPosition: 'top',
      },
    ],
  },
  {
    path: '/customers',
    title: 'Customers',
    roles: ['SUPER_ADMIN', 'ADMIN', 'AGENT'],
    steps: [
      {
        id: 'customers-list',
        title: 'Customer Directory',
        description: 'View all your customers in one place. Each entry includes contact info, order history, and outstanding balance.',
        panelPosition: 'center',
      },
      {
        id: 'customers-search',
        title: 'Search Customers',
        description: 'Find customers by name, phone, or email. The smart search helps you locate anyone quickly.',
        highlight: '[data-tour="customers-search"]',
        panelPosition: 'bottom',
      },
      {
        id: 'customers-actions',
        title: 'Customer Actions',
        description: 'Call, message, or view order history for any customer. Stay on top of relationships with quick-access tools.',
        highlight: '[data-tour="customers-actions"]',
        panelPosition: 'left',
      },
    ],
  },
  {
    path: '/commissions',
    title: 'Commissions',
    roles: ['SUPER_ADMIN', 'ADMIN'],
    steps: [
      {
        id: 'commissions-overview',
        title: 'Commission Tracking',
        description: 'Monitor agent commissions and payouts. See who\'s earning and track payout history across your team.',
        panelPosition: 'center',
      },
      {
        id: 'commissions-breakdown',
        title: 'Earnings Breakdown',
        description: 'Each agent\'s total commission, paid amount, and pending balance is laid out clearly. Click to view per-order details.',
        highlight: '[data-tour="commissions-breakdown"]',
        panelPosition: 'top',
      },
    ],
  },
  {
    path: '/settings',
    title: 'Settings',
    roles: ['SUPER_ADMIN', 'ADMIN'],
    steps: [
      {
        id: 'settings-account',
        title: 'Account Settings',
        description: 'Manage your profile, notification preferences, and account security from this page.',
        panelPosition: 'center',
      },
      {
        id: 'settings-preferences',
        title: 'Preferences',
        description: 'Customize your experience — language, date format, and notification settings are all here.',
        highlight: '[data-tour="settings-preferences"]',
        panelPosition: 'top',
      },
    ],
  },
]

const agentTour: TourPage[] = [
  {
    path: '/',
    title: 'Dashboard',
    roles: ['AGENT'],
    steps: [
      {
        id: 'dashboard-welcome',
        title: 'Welcome to Ebee!',
        description: 'This quick tour will show you around. Your Dashboard gives you a snapshot of your performance and pending tasks.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Your Metrics',
        description: 'See your personal stats — orders placed, customers acquired, and commissions earned.',
        highlight: '[data-tour="dashboard-stats"]',
        panelPosition: 'bottom',
      },
    ],
  },
  {
    path: '/orders',
    title: 'Orders',
    roles: ['AGENT'],
    steps: [
      {
        id: 'orders-list',
        title: 'Your Orders',
        description: 'All orders you\'ve placed appear here. Track their status and follow up with customers.',
        panelPosition: 'center',
      },
      {
        id: 'orders-new',
        title: 'Place Orders',
        description: 'Click "New Order" to quickly create an order for a customer. The quick order form makes it fast and easy.',
        highlight: '[data-tour="orders-new"]',
        panelPosition: 'bottom',
      },
    ],
  },
  {
    path: '/customers',
    title: 'Customers',
    roles: ['AGENT'],
    steps: [
      {
        id: 'customers-list',
        title: 'Your Customers',
        description: 'Manage the customers you\'ve brought in. View their contact info, order history, and balances.',
        panelPosition: 'center',
      },
    ],
  },
  {
    path: '/commissions',
    title: 'Commissions',
    roles: ['AGENT'],
    steps: [
      {
        id: 'commissions-overview',
        title: 'Your Earnings',
        description: 'Track your commissions and see how much you\'ve earned. All your payouts are recorded here.',
        panelPosition: 'center',
      },
    ],
  },
  {
    path: '/orders/quick',
    title: 'Quick Order',
    roles: ['AGENT'],
    steps: [
      {
        id: 'quickorder-form',
        title: 'Quick Order Form',
        description: 'This is your go-to tool for placing orders fast. Select a customer, pick products, and submit in seconds.',
        panelPosition: 'center',
      },
    ],
  },
]

const driverTour: TourPage[] = [
  {
    path: '/',
    title: 'Dashboard',
    roles: ['DRIVER'],
    steps: [
      {
        id: 'dashboard-welcome',
        title: 'Welcome to Ebee!',
        description: 'This quick tour will get you started. Your Dashboard shows your delivery stats and any new assignments.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Your Stats',
        description: 'See your delivery count, completed trips, and pending pickups at a glance.',
        highlight: '[data-tour="dashboard-stats"]',
        panelPosition: 'bottom',
      },
    ],
  },
  {
    path: '/delivery',
    title: 'Deliveries',
    roles: ['DRIVER'],
    steps: [
      {
        id: 'delivery-list',
        title: 'Your Deliveries',
        description: 'All your assigned deliveries are listed here. Each shows pickup location, drop-off address, and delivery status.',
        panelPosition: 'center',
      },
      {
        id: 'delivery-actions',
        title: 'Update Status',
        description: 'Mark deliveries as picked up, in transit, or delivered. Keep customers and your dispatcher informed in real time.',
        highlight: '[data-tour="delivery-actions"]',
        panelPosition: 'top',
      },
    ],
  },
]

export function getTourPages(role: Role): TourPage[] {
  switch (role) {
    case 'DRIVER':
      return driverTour
    case 'AGENT':
      return agentTour
    default:
      return fullTour
  }
}
