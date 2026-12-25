// Prepare one validated edition, then let Next generate every static route.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import nextEnv from '@next/env'
import { readFileSync } from 'node:fs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { loadEnvConfig } = nextEnv
loadEnvConfig(process.cwd(), false)
for (const args of [
  ['node_modules/typescript/bin/tsc', '--project', 'tsconfig.source.json'],
  ['scripts/check-reader-source.mjs', '--build'],
  ['scripts/prepare-reader-fonts.mjs'],
  ['node_modules/next/dist/bin/next', 'build'],
  ['scripts/prepare-offline.mjs'],
]) {
  if (args[0] === 'node_modules/next/dist/bin/next') process.env.NEXT_PUBLIC_MUSHAF_FONT_VERSION = JSON.parse(readFileSync('.mushaf-build/fonts.json', 'utf8')).version
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
