import type { Role } from '@/types'

/** Where each role starts. The dashboard is about the whole business, which agents and drivers may not see. */
export const homePath = (role?: Role) => (role === 'AGENT' ? '/orders' : role === 'DRIVER' ? '/delivery' : '/')
