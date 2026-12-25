import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { cpSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

test('build bootstrap loads its explicit env dependency in native ESM without Next internals', () => {
  const dependencies = JSON.parse(readFileSync('package.json', 'utf8')).dependencies
  assert.equal(dependencies['@next/env'], dependencies.next)
  const fixture = mkdtempSync(join(tmpdir(), 'mushaf-bootstrap-'))
  try {
    mkdirSync(join(fixture, 'scripts'))
    mkdirSync(join(fixture, '.mushaf-build'))
    writeFileSync(join(fixture, '.mushaf-build', 'fonts.json'), JSON.stringify({ version: 'test-font-version' }))
    mkdirSync(join(fixture, 'node_modules', '@next'), { recursive: true })
    // Only the explicitly declared environment package is installed here.
    // Compiler, source-fetch and Next subprocesses are recorded, not run.
    cpSync(dirname(require.resolve('@next/env/package.json')), join(fixture, 'node_modules', '@next', 'env'), { recursive: true })
    copyFileSync('scripts/build-reader.mjs', join(fixture, 'scripts', 'build-reader.mjs'))
    writeFileSync(join(fixture, '.env.production'), 'MUSHAF_BOOTSTRAP_FILE=loaded\nMUSHAF_BOOTSTRAP_OVERRIDE=file\n')
    const preload = join(fixture, 'record-build.cjs')
    writeFileSync(preload, `
      const assert = require('node:assert/strict')
      const childProcess = require('node:child_process')
      const { syncBuiltinESMExports } = require('node:module')
      const calls = []
      childProcess.spawnSync = (executable, args, options) => {
        assert.equal(executable, process.execPath)
        assert.equal(options.env.MUSHAF_BOOTSTRAP_FILE, 'loaded')
        assert.equal(options.env.MUSHAF_BOOTSTRAP_OVERRIDE, 'platform')
        calls.push(args)
        return { status: 0 }
      }
      syncBuiltinESMExports()
      process.on('exit', () => {
        assert.deepEqual(calls, [
          ['node_modules/typescript/bin/tsc', '--project', 'tsconfig.source.json'],
          ['scripts/check-reader-source.mjs', '--build'],
          ['scripts/prepare-reader-fonts.mjs'],
          ['node_modules/next/dist/bin/next', 'build'],
          ['scripts/prepare-offline.mjs'],
        ])
        console.log('Bootstrap passed')
      })
    `)
    const taskEnv: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production', MUSHAF_BOOTSTRAP_OVERRIDE: 'platform' }
    delete taskEnv.__NEXT_PROCESSED_ENV
    delete taskEnv.MUSHAF_BOOTSTRAP_FILE
    const output = execFileSync(process.execPath, ['--require', preload, join(fixture, 'scripts', 'build-reader.mjs')], { env: taskEnv, encoding: 'utf8' })
    assert.match(output, /Bootstrap passed/)
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
})
