import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import type { APIRequestContext } from '@playwright/test'
import { APP_URL } from '../stack/config'
import { createAgent, createDriver, loginAsAdmin } from './api'

export const PASSWORD = 'E2e-Role!Pass456'

const compose = fileURLToPath(new URL('../stack/docker-compose.yml', import.meta.url))

/**
 * Mail is off, so an emailed code can't be read. The backend only keeps its hash in the stack's
 * own Redis, so a test can put a code it knows there instead.
 */
function plantCode(key: string, code: string) {
  const hash = createHash('sha256').update(code).digest('hex')
  execFileSync('docker', ['compose', '-f', compose, 'exec', '-T', 'redis', 'redis-cli', 'set', key, hash, 'EX', '300'])
}

export const plantResetCode = (email: string, code: string) => plantCode(`otp:${email}`, code)

/** A backup code is its own: a password reset code does not pass for it. */
export const plantBackupCode = (email: string, code: string) => plantCode(`otp:backup operation:${email}`, code)

async function ok(response: Awaited<ReturnType<APIRequestContext['post']>>, what: string) {
  if (!response.ok()) throw new Error(`${what} failed: ${response.status()} ${await response.text()}`)
  return (await response.json()).data
}

/** Gives an account a known password, the same way its owner would after forgetting it. */
export async function setPassword(request: APIRequestContext, email: string, password = PASSWORD) {
  await ok(await request.post(`${APP_URL}/api/auth/forgot-password`, { data: { email } }), 'forgot-password')
  plantResetCode(email, '246810')
  const verified = await ok(await request.post(`${APP_URL}/api/auth/verify-otp`, { data: { email, otp: '246810' } }), 'verify-otp')
  const resetToken = typeof verified === 'string' ? verified : verified.resetToken
  await ok(await request.post(`${APP_URL}/api/auth/reset-password`, { data: { resetToken, newPassword: password } }), 'reset-password')
}

const phone = () => `07${Math.floor(10000000 + Math.random() * 89999999)}`
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`

/** An ADMIN. Admins are only let in from addresses on their allow list. */
export async function createAdmin(request: APIRequestContext, { allowThisMachine = true } = {}) {
  const email = `e2e-manager-${unique()}@example.com`
  const token = await loginAsAdmin(request)
  const headers = { Authorization: `Bearer ${token}` }
  const user = await ok(await request.post(`${APP_URL}/api/users`, {
    headers,
    data: { email, password: PASSWORD, firstName: 'E2E', lastName: 'Manager', phoneNumber: phone(), role: 'ADMIN' },
  }), 'create admin')
  if (allowThisMachine) {
    // Stands for ::1 as well.
    await ok(await request.post(`${APP_URL}/api/ip-whitelist`, { headers, data: { userId: user.id, ipAddress: '127.0.0.1' } }), 'allow address')
  }
  await setPassword(request, email)
  return { email }
}

export async function createAgentAccount(request: APIRequestContext) {
  const email = `e2e-agent-${unique()}@example.com`
  await createAgent(request, { email, firstName: 'E2E', lastName: 'Agent', addressLine1: '1 Agent St', city: 'Jaffna', district: 'Jaffna' })
  await setPassword(request, email)
  return { email }
}

export async function createDriverAccount(request: APIRequestContext) {
  const email = `e2e-driver-${unique()}@example.com`
  await createDriver(request, { email, firstName: 'E2E', lastName: 'Driver', phoneNumber: phone(), licenseNumber: `L-${unique()}` })
  await setPassword(request, email)
  return { email }
}
