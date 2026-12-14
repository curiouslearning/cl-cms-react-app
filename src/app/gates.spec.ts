import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Config } from 'jest'

/** Constitution Principle IV (v4.1.0): `npm run verify` runs every gate, the start-up budget included (T043). */
// The Jest configuration is an ES module; its default export is a plain object.
const jestConfig = (jest.requireActual<{ default: Config }>(join(process.cwd(), 'jest.config.js'))).default

const scripts = (JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts

describe('quality gates (constitution 4.1.0, T043)', () => {
  it('runs lint, typecheck, test (with coverage), build and the size check, in that order', () => {
    expect(scripts['verify']).toBe('npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run size')
    expect(scripts['test:coverage']).toBe('jest --coverage')
  })

  it('fails a coverage run below 80% statements, branches, functions or lines (spec 076, US1)', () => {
    expect(jestConfig.coverageThreshold).toEqual({ global: { statements: 80, branches: 80, functions: 80, lines: 80 } })
  })

  it('counts every source file and no spec file or test helper (spec 076, US1)', () => {
    // Exactly these: an added exclusion would hide source from the 80% floor.
    expect(jestConfig.collectCoverageFrom).toEqual([
      'src/**/*.{ts,tsx}',
      '!src/**/*.spec.{ts,tsx}',
      '!src/test/**',
      '!src/**/test/**',
      '!src/**/testHosts.tsx',
      '!src/main.tsx',
    ])
    // Nor a second list that would drop files from it.
    expect(jestConfig.coveragePathIgnorePatterns).toBeUndefined()
  })

  it('checks initial JS against the 150 kB gzip budget', () => {
    expect(scripts['size']).toBe('node scripts/initial-js.mjs 150')
  })
})
