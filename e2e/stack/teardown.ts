import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export default function teardown() {
  execFileSync('docker', ['compose', '-f', fileURLToPath(new URL('./docker-compose.yml', import.meta.url)), 'down', '-v'], { stdio: 'inherit' })
}
