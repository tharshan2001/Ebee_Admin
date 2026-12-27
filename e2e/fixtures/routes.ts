/** Every signed-in route in App.tsx and who may open it. A new route belongs here too. */
/** An id no record has. */
export const MISSING_ID = '00000000-0000-0000-0000-000000000000'

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'AGENT' | 'DRIVER'

const EVERYONE: Role[] = ['SUPER_ADMIN', 'ADMIN', 'AGENT', 'DRIVER']
const ADMINS: Role[] = ['SUPER_ADMIN', 'ADMIN']
const SUPER: Role[] = ['SUPER_ADMIN']
const SELLERS: Role[] = ['SUPER_ADMIN', 'ADMIN', 'AGENT']

/** Where each role starts, and where a page it may not open sends it. */
export const HOME: Record<Role, string> = { SUPER_ADMIN: '/', ADMIN: '/', AGENT: '/orders', DRIVER: '/delivery' }

export const ROUTES: [path: string, roles: Role[]][] = [
  ['/', ADMINS],
  ['/orders', SELLERS], ['/orders/quick', SELLERS], [`/orders/${MISSING_ID}`, SELLERS],
  ['/customers', SELLERS], [`/customers/${MISSING_ID}`, SELLERS], [`/customers/${MISSING_ID}/orders`, SELLERS],
  ['/products', EVERYONE], [`/products/${MISSING_ID}`, EVERYONE],
  ['/commissions', SELLERS], [`/commissions/${MISSING_ID}`, SELLERS],
  ['/expenses', EVERYONE], ['/settings', EVERYONE],
  ['/delivery', ['SUPER_ADMIN', 'ADMIN', 'DRIVER']],
  [`/trips/${MISSING_ID}`, ['SUPER_ADMIN', 'ADMIN', 'DRIVER']],
  ...([
    '/agents', `/agents/${MISSING_ID}`, `/agents/${MISSING_ID}/edit`, '/agent-applications',
    '/drivers', `/drivers/${MISSING_ID}`,
    '/trips', `/trips/${MISSING_ID}/assign-orders`, '/tracking', '/calendar',
    '/products/new', `/products/${MISSING_ID}/edit`, `/products/${MISSING_ID}/stock-history`, `/products/${MISSING_ID}/cost-layers`,
    '/products/import', '/stock/import', '/customers/import', '/suppliers/import',
    '/categories', '/brands', '/units', '/variation-templates', '/pricing',
    '/combos', '/combos/new', `/combos/${MISSING_ID}`, `/combos/${MISSING_ID}/edit`,
    '/stock', '/stock-control', '/locations', '/stock-transfers', '/stock-adjustments', '/stock-adjustments/new',
    '/production', '/production/new', '/production/recipes',
    '/suppliers', '/supplier-dues', '/purchase-orders', '/purchase-orders/new', `/purchase-orders/${MISSING_ID}`,
    '/customer-money', '/finance', '/finance/accounts', '/finance/statements', '/finance/vat',
    '/accounting', '/accounting/ledgers', '/accounting/checks',
    '/messaging', '/activity', '/database-backup',
  ].map((path): [string, Role[]] => [path, ADMINS])),
  ['/admin/users', SUPER], ['/admin/ip-whitelist', SUPER], ['/admin/commission-config', SUPER],
]

/** Old addresses that must keep working. */
export const REDIRECTS: [from: string, to: string][] = [
  ['/imports', '/products'],
  ['/accounting/trial-balance', '/accounting/ledgers'],
  ['/accounting/aging', '/customer-money?tab=aging'],
  ['/customer-dues', '/customer-money'],
  ['/customer-advance', '/customer-money?tab=advances'],
]
