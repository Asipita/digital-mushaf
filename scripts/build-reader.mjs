// Prepare one validated edition, then let Next generate every static route.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { loadEnvConfig } = createRequire(new URL('../node_modules/next/package.json', import.meta.url))('@next/env')
loadEnvConfig(process.cwd(), false)
for (const args of [
  ['node_modules/typescript/bin/tsc', '--project', 'tsconfig.source.json'],
  ['scripts/check-reader-source.mjs', '--build'],
  ['node_modules/next/dist/bin/next', 'build'],
]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
