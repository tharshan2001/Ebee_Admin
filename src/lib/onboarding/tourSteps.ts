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
        title: 'Welcome to Ebee',
        description: 'A short tour of the main pages, starting with the dashboard.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Totals',
        description: 'Total customers, orders, revenue and pending actions for the period you pick.',
        highlight: '[data-tour="dashboard-stats"]',
        panelPosition: 'bottom',
      },
      {
        id: 'dashboard-charts',
        title: 'Trends',
        description: 'Revenue and order charts over time.',
        highlight: '[data-tour="dashboard-charts"]',
        panelPosition: 'top',
      },
      {
        id: 'dashboard-recent',
        title: 'Recent activity',
        description: 'The latest orders and customer activity. Click an entry to open it.',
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
        title: 'Order list',
        description: 'Every customer order with its status, amount and assigned agent.',
        panelPosition: 'center',
      },
      {
        id: 'orders-filters',
        title: 'Filter and search',
        description: 'Filter orders by status, date range or customer, or search for a specific order.',
        highlight: '[data-tour="orders-filters"]',
        panelPosition: 'bottom',
      },
      {
        id: 'orders-status',
        title: 'Order statuses',
        description: 'Orders move from Pending to Confirmed, Processing, Shipped and Delivered. The coloured badge shows where each one is.',
        highlight: '[data-tour="orders-status"]',
        panelPosition: 'top',
      },
      {
        id: 'orders-actions',
        title: 'Take action',
        description: 'Use the action buttons to update status, assign drivers, print invoices or cancel orders.',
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
        title: 'Catalog',
        description: 'Each card shows the product image, name, price and stock level.',
        panelPosition: 'center',
      },
      {
        id: 'products-search',
        title: 'Find products',
        description: 'Search by name or category.',
        highlight: '[data-tour="products-search"]',
        panelPosition: 'bottom',
      },
      {
        id: 'products-actions',
        title: 'Edit products',
        description: 'Edit product details, update stock or remove listings. Click a product to open it.',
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
        title: 'Customer list',
        description: 'Contact info, order history and outstanding balance for each customer.',
        panelPosition: 'center',
      },
      {
        id: 'customers-search',
        title: 'Search customers',
        description: 'Search by name, phone or email.',
        highlight: '[data-tour="customers-search"]',
        panelPosition: 'bottom',
      },
      {
        id: 'customers-actions',
        title: 'Customer actions',
        description: 'Call, message or view the order history of any customer.',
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
        title: 'Commissions',
        description: 'Agent commissions and payout history.',
        panelPosition: 'center',
      },
      {
        id: 'commissions-breakdown',
        title: 'Earnings per agent',
        description: 'Each agent\'s total, paid and pending commission. Click one for per-order details.',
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
        title: 'Account settings',
        description: 'Your profile, notification preferences and account security.',
        panelPosition: 'center',
      },
      {
        id: 'settings-preferences',
        title: 'Preferences',
        description: 'Language, date format and notification settings.',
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
        title: 'Welcome to Ebee',
        description: 'A short tour of your dashboard: your performance and pending tasks.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Your numbers',
        description: 'Orders placed, customers acquired and commissions earned.',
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
        title: 'Your orders',
        description: 'Orders you\'ve placed, with their status. Follow up with customers from here.',
        panelPosition: 'center',
      },
      {
        id: 'orders-new',
        title: 'Place an order',
        description: 'Click "New Order" to create an order for a customer with the quick order form.',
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
        title: 'Your customers',
        description: 'Customers you\'ve brought in, with contact info, order history and balances.',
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
        title: 'Your earnings',
        description: 'Your commissions and payouts.',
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
        title: 'Quick order form',
        description: 'Select a customer, pick products and submit.',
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
        title: 'Welcome to Ebee',
        description: 'A short tour of your dashboard: delivery stats and new assignments.',
        panelPosition: 'center',
      },
      {
        id: 'dashboard-stats',
        title: 'Your stats',
        description: 'Delivery count, completed trips and pending pickups.',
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
        title: 'Your deliveries',
        description: 'Assigned deliveries with pickup location, drop-off address and status.',
        panelPosition: 'center',
      },
      {
        id: 'delivery-actions',
        title: 'Update status',
        description: 'Mark deliveries as picked up, in transit or delivered.',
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
