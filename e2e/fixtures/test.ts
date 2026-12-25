import { test as base, type BrowserContext } from '@playwright/test'
import { APP_URL } from '../stack/config'
import { PASSWORD } from './accounts'
import { users } from './users'

/**
 * Signs the context in again as the user of its saved session. Each renewal replaces the session's cookie, so the
 * one in the saved file soon stops working. The file still says who is signed in and that they have seen the tour.
 */
export async function ownSession(context: BrowserContext) {
  const { origins } = await context.storageState()
  const saved = origins.flatMap(o => o.localStorage).find(item => item.name === 'auth-storage')
  const email = saved && JSON.parse(saved.value).state.user?.email
  if (!email) return
  const password = email === users.admin.email ? users.admin.password : PASSWORD
  // The context's own request, so the cookie lands in its browser
  const response = await context.request.post(`${APP_URL}/api/auth/login`, { data: { email, password } })
  if (!response.ok()) throw new Error(`Sign-in for ${email} failed: ${response.status()}`)
}

/** Playwright's test, with a session of its own for each test that uses a saved one. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await ownSession(context)
    await provide(context)
  },
})
