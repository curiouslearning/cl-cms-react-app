import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Constitution Principle IV (v4.1.0): `npm run verify` runs every gate, the start-up budget included (T043). */
const scripts = (JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts

describe('quality gates (constitution 4.1.0, T043)', () => {
  it('runs lint, typecheck, test, build and the size check, in that order', () => {
    expect(scripts['verify']).toBe('npm run lint && npm run typecheck && npm test && npm run build && npm run size')
  })

  it('checks initial JS against the 150 kB gzip budget', () => {
    expect(scripts['size']).toBe('node scripts/initial-js.mjs 150')
  })
})
