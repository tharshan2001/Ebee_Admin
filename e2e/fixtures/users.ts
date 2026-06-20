export const users = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || '',
    password: process.env.E2E_ADMIN_PASSWORD || '',
    role: 'SUPER_ADMIN' as const,
  },
}

export function requireAdminCredentials() {
  if (!users.admin.email || !users.admin.password) {
    throw new Error(
      'E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD must be set. ' +
        'Example: E2E_ADMIN_EMAIL=super@ebee.lk E2E_ADMIN_PASSWORD=Super@dmin123! npm run test:e2e'
    )
  }
  return users.admin
}
