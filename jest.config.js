/** @type {import('jest').Config} */
export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  // Gherkin-style tests: `*.feature` files are executed by their `*.steps.tsx` definitions.
  testMatch: ['**/*.steps.ts', '**/*.steps.tsx'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  transform: {
    '^.+\\.(t|j)sx?$': 'babel-jest',
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '\\.(svg|png|jpe?g|gif|webp)$': '<rootDir>/src/test/file-stub.ts',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.steps.{ts,tsx}', '!src/test/**', '!src/main.tsx'],
}
