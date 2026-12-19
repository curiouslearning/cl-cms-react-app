// Tests format times in UTC, whatever the machine's zone; the format spec passes other zones explicitly.
process.env.TZ = 'UTC'

import { availableParallelism } from 'node:os'

/** @type {import('jest').Config} */
export default {
  // jsdom plus the Fetch, Encoding and structuredClone globals browsers have (see the file for why).
  testEnvironment: '<rootDir>/src/test/jsdom-environment.cjs',
  roots: ['<rootDir>/src'],
  // Spec files live next to the file they test: `Foo.tsx` → `Foo.spec.tsx`.
  testMatch: ['**/*.spec.ts', '**/*.spec.tsx'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  // Above Testing Library's 5 s wait (src/test/setup.ts), so a slow query fails with its own message, not a timeout.
  // Role queries over large tables can take seconds when every worker is busy under `npm run verify`.
  testTimeout: 15_000,
  // On a GitHub runner (GITHUB_ACTIONS=true), one worker fewer than the CPUs so the main process keeps one, from two to
  // four: three on a four-CPU runner (Git Issue #132; the #80 audit: Jest is about 90% of `verify`). Elsewhere with CI=true, which is how the local gate run
  // (`CI=true npm run verify`, env.README.md section 5) sets it, two: a CI container can report the host's CPU count
  // rather than the job's share, so Jest would start far too many workers (spec 006, research R7), and the local
  // rule is two. Other local runs keep Jest's default.
  ...(process.env['GITHUB_ACTIONS'] === 'true'
    ? { maxWorkers: Math.min(4, Math.max(2, availableParallelism() - 1)) }
    : process.env['CI'] === 'true'
      ? { maxWorkers: 2 }
      : {}),
  // react-jsonschema-form (spec 008): its CommonJS build imports MUI's default exports in Node mode, which yields the
  // module object instead of the component, so tests load its ES build, compiled by babel-jest like our own code, as
  // the ESM-only package it requires.
  transformIgnorePatterns: ['/node_modules/(?!(@rjsf|@x0k/json-schema-merge)/)'],
  transform: {
    '^.+\\.(t|j)sx?$': 'babel-jest',
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@rjsf/(core|mui|utils|validator-ajv8)$': '<rootDir>/node_modules/@rjsf/$1/lib/index.js',
    '\\.(svg|png|jpe?g|gif|webp)$': '<rootDir>/src/test/file-stub.ts',
  },
  // Source only: no spec files and no test helpers (src/test/, any test/ folder such as src/app/test/, and
  // feature-local test hosts), spec 076.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.spec.{ts,tsx}',
    '!src/test/**',
    '!src/**/test/**',
    '!src/**/testHosts.tsx',
    '!src/main.tsx',
  ],
  // The floor `npm run verify` holds (spec 076): the API's 80% on every measure. It applies whenever coverage is
  // collected, so a partial run (`npx jest <paths>`, `npm test -- <file>`) is not held to it.
  coverageThreshold: { global: { statements: 80, branches: 80, functions: 80, lines: 80 } },
}
