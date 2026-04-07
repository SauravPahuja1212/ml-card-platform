import { execSync, spawn, spawnSync } from 'child_process'
import path from 'path'

const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://localhost:3000'
const HEALTH_URL = `${GATEWAY_URL}/health`
const PROJECT_ROOT = path.resolve(__dirname, '..')
const DOCKER_COMPOSE_DIR = path.resolve(__dirname, '../ai-platform')
const MAX_WAIT_MS = 180_000
const POLL_INTERVAL_MS = 3_000
const SHOULD_PREP_ML = process.env.E2E_PREP_ML !== '0'

async function isBackendUp(): Promise<boolean> {
  try {
    const res = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(3000) })
    return res.ok
  } catch {
    return false
  }
}

async function waitForBackend(label: string): Promise<void> {
  const deadline = Date.now() + MAX_WAIT_MS
  console.log(`\n⏳ Waiting for backend at ${HEALTH_URL} (up to ${MAX_WAIT_MS / 1000}s)...`)
  while (Date.now() < deadline) {
    if (await isBackendUp()) {
      console.log(`✅ Backend is up (${label})`)
      return
    }
    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS))
  }
  throw new Error(
    `❌ Backend did not become healthy at ${HEALTH_URL} within ${MAX_WAIT_MS / 1000}s.\n` +
    `   Check Docker logs: docker compose -f ai-platform/docker-compose.yml logs`
  )
}

async function runDockerCompose(): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      'docker',
      ['compose', '--env-file', 'configs/local.env', 'up', '--build', '-d', '--wait'],
      { cwd: DOCKER_COMPOSE_DIR, stdio: 'inherit' }
    )
    proc.on('close', code => {
      if (code === 0) {
        resolve()
      } else {
        console.warn(`⚠️  docker compose up exited with code ${code} — will still poll gateway...`)
        resolve()
      }
    })
    proc.on('error', reject)
  })
}

function runMlPrepIfEnabled(): void {
  if (!SHOULD_PREP_ML) {
    console.log('\n⏭️  Skipping ML prep (E2E_PREP_ML=0)')
    return
  }

  console.log('\n🧠 Preparing local ML data + model artifacts (make prep-demo)...')
  const result = spawnSync('make', ['prep-demo'], {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
    env: process.env,
  })
  if (result.error) {
    throw new Error(`❌ Failed to run make prep-demo: ${result.error.message}`)
  }
  if (result.status !== 0) {
    throw new Error(`❌ make prep-demo failed with exit code ${result.status}`)
  }
}

export default async function globalSetup() {
  const backendAlreadyUp = await isBackendUp()
  if (backendAlreadyUp) {
    console.log(`\n✅ Backend already running at ${GATEWAY_URL}`)
  }
  if (!backendAlreadyUp) {
    console.log(`\n🐳 Backend not detected at ${GATEWAY_URL} — starting Docker Compose...`)

    // Check Docker is available
    try {
      execSync('docker info', { stdio: 'ignore' })
    } catch {
      throw new Error(
        '❌ Docker is not running. Please start Docker Desktop and try again, ' +
        `or start the backend manually:\n   cd ai-platform && docker compose up --build`
      )
    }

    await runDockerCompose()
    await waitForBackend('docker compose')
  }

  runMlPrepIfEnabled()
  await waitForBackend('ml prep')
}
