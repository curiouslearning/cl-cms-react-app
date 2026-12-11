#!/usr/bin/env node
// Rewrites src/test/contract/openapi-schemas.json from an API checkout (spec 076): the contract's version and its
// `components.schemas`, which src/test/contractFixtures.spec.ts checks the fixtures against. It reads the API's
// docs/openapi.yaml with the API checkout's own `yaml` package, so the web gains no dependency.
//
//   node scripts/contract/refresh-schemas.mjs --api ../cl-cms-express-api
//
// Then review the diff, fix any fixture the check now refuses, and move CONTRACT_VERSION if the version changed.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const flag = process.argv.indexOf('--api')
const api = flag === -1 ? undefined : process.argv[flag + 1]
if (!api) {
  console.error('usage: refresh-schemas.mjs --api <path to a cl-cms-express-api checkout>')
  process.exit(2)
}
const root = resolve(api)
const { parse } = createRequire(join(root, 'package.json'))('yaml')
const contract = parse(readFileSync(join(root, 'docs/openapi.yaml'), 'utf8'))
// The commit that last changed the contract, so the snapshot names the same source whatever branch is checked out.
const commit = execFileSync('git', ['-C', root, 'log', '-1', '--format=%h', '--', 'docs/openapi.yaml'], { encoding: 'utf8' }).trim()

const snapshot = {
  version: contract.info.version,
  source: `cl-cms-express-api docs/openapi.yaml at ${commit}`,
  schemas: contract.components.schemas,
}
const out = new URL('../../src/test/contract/openapi-schemas.json', import.meta.url)
writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`)
console.log(`contract v${snapshot.version} (${Object.keys(snapshot.schemas).length} schemas) from ${commit} → ${out.pathname}`)
