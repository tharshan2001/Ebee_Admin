// Starts an empty database and the backend for the e2e tests. Playwright runs this.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const stack = JSON.parse(readFileSync(join(here, 'stack.json'), 'utf8'))
const core = resolve(process.env.EBEE_CORE_DIR || join(root, '../Ebee_Core'))
if (!existsSync(join(core, 'mvnw'))) {
  console.error(`Backend not found at ${core}. Set EBEE_CORE_DIR to your Ebee_Core checkout.`)
  process.exit(1)
}

const compose = (...args) => execFileSync('docker', ['compose', '-f', join(here, 'docker-compose.yml'), ...args], { stdio: 'inherit' })
compose('down', '-v')
compose('up', '-d', '--wait')

execFileSync('./mvnw', ['-q', '-DskipTests', 'package'], { cwd: core, stdio: 'inherit' })
const jar = readdirSync(join(core, 'target')).find(f => f.endsWith('.jar') && !f.endsWith('.original'))
const javaHome = execFileSync('./mvnw', ['-v'], { cwd: core }).toString().match(/runtime: (.+)/)?.[1]

const workDir = join(root, 'test-results/stack')
mkdirSync(workDir, { recursive: true })
const secret = () => randomBytes(48).toString('hex')

// A clean environment: real mail, SMS or WhatsApp credentials exported in the shell never reach it.
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  SERVER_PORT: String(stack.apiPort),
  DB_URL: `jdbc:postgresql://localhost:${stack.dbPort}/ebee_e2e`,
  DB_USERNAME: 'ebee',
  DB_PASSWORD: 'ebee',
  REDIS_PORT: String(stack.redisPort),
  JWT_SECRET: secret(),
  JWT_RESET_SECRET: secret(),
  SUPER_ADMIN_EMAIL: stack.admin.email,
  SUPER_ADMIN_PASSWORD: stack.admin.password,
  SUPER_ADMIN_PHONE: stack.admin.phone,
  APP_CORS_ALLOWED_ORIGINS: `http://localhost:${stack.appPort}`,
  // Nothing leaves the machine.
  MAIL_HOST: 'localhost',
  MAIL_PORT: '1',
  NOTIFICATION_PUSH_ENABLED: 'false',
  APP_ASSISTANT_ENABLED: 'false',
  WHATSAPP_API_BASE_URL: 'http://localhost:1',
  DIALOG_SMS_API_URL: 'http://localhost:1',
  // No file storage yet: tests that upload files need it added to the compose file.
  MINIO_ENDPOINT_URL: 'http://localhost:1',
  MINIO_ACCESS_KEY: 'unused',
  MINIO_SECRET_KEY: 'unused-unused',
  MINIO_BUCKET_NAME: 'unused',
  // The tests sign in far more often than a person does. The names must spell out each word (MAX_PER_IP):
  // the run together form (MAXPERIP) is silently ignored, which leaves the real limits on.
  RATE_LIMITING_LOGIN_MAX_ATTEMPTS: '1000',
  RATE_LIMITING_GENERIC_MAX_REQUESTS: '100000',
  RATE_LIMITING_IP_MAX_REQUESTS: '100000',
  RATE_LIMITING_READ_MAX_REQUESTS: '100000',
  RATE_LIMITING_PASSWORD_RESET_MAX_PER_EMAIL: '1000',
  RATE_LIMITING_PASSWORD_RESET_MAX_PER_IP: '1000',
}

const java = javaHome ? join(javaHome, 'bin/java') : 'java'
const backend = spawn(java, ['-jar', join(core, 'target', jar)], { cwd: workDir, env, stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => backend.kill(signal))
backend.on('exit', code => process.exit(code ?? 0))
