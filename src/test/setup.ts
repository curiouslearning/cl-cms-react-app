import '@testing-library/jest-dom'
import { configure } from '@testing-library/react'

// Role queries over the larger tables (manifests, languages) can take over a second when every worker is busy under
// `npm run verify`; the default 1 s wait made those specs flaky. A longer ceiling only matters when a test would
// otherwise fail.
configure({ asyncUtilTimeout: 5000 })
