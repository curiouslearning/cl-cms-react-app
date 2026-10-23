// Tests format times in UTC, whatever the machine's zone; the format spec passes other zones explicitly.
process.env.TZ = 'UTC'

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
  // On CI, at most 2 workers: a CI container can report the host's CPU count rather than the job's share, so Jest
  // would start far too many workers (spec 006, research R7). Local runs keep Jest's default.
  ...(process.env['CI'] === 'true' ? { maxWorkers: 2 } : {}),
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
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.spec.{ts,tsx}', '!src/test/**', '!src/main.tsx'],
}
