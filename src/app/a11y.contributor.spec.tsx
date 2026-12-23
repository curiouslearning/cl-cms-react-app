import { describeAccessibilityFor } from '@/test/a11y'

/** The accessibility sweep for the contributor role (spec 004, FR-005 / SC-002; Git Issue #132): see `src/test/a11y.tsx`. */

jest.setTimeout(30_000)

describeAccessibilityFor('contributor')
