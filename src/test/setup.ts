import '@testing-library/jest-dom'
import { configure } from '@testing-library/react'
import { toHaveNoViolations } from 'jest-axe'

// `expect(await axe(container)).toHaveNoViolations()` (Constitution VI).
expect.extend(toHaveNoViolations)

// Role queries over the larger tables (languages, the language library) can take over a second when every worker is busy under
// `npm run verify`; the default 1 s wait made those specs flaky. A longer ceiling only matters when a test would
// otherwise fail.
configure({ asyncUtilTimeout: 5000 })

// jsdom lays nothing out and has no `scrollIntoView`; every browser the app supports has it.
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView = () => undefined
