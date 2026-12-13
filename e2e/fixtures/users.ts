import { ADMIN } from '../stack/config'

export const users = {
  admin: { email: ADMIN.email, password: ADMIN.password, role: 'SUPER_ADMIN' as const },
}

export function requireAdminCredentials() {
  return users.admin
}
