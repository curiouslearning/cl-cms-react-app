import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The start-up bundle budget (constitution, 150 kB gzip of initial JS; spec 004 T027). The files every first page
 * load runs build on the MUI core already in the start-up chunks (`Box`, `Stack`, `Paper`, `Typography`, `Button`,
 * `CssBaseline`). Components only some screens need stay in lazily loaded chunks: the sections, the sign-in page
 * and the delivery banner.
 */
const STARTUP_FILES = [
  'src/app/App.tsx',
  'src/app/routes.tsx',
  'src/app/layout/AppLayout.tsx',
  'src/app/layout/SideNav.tsx',
  'src/app/pages/NotFoundPage.tsx',
  'src/app/pages/RouteErrorPage.tsx',
  'src/features/auth/components/guards.tsx',
  'src/features/auth/components/ServerUnavailable.tsx',
  'src/features/publish/components/DeliveryStatusProvider.tsx',
  'src/shared/ui/button.tsx',
  'src/shared/ui/card.tsx',
  'src/shared/ui/confirm.tsx',
  'src/shared/ui/link.tsx',
  'src/shared/ui/notice.tsx',
  'src/shared/ui/page.tsx',
  'src/shared/ui/toaster.tsx',
]

const HEAVY = /@mui\/material\/(Alert|AppBar|Avatar|Link|IconButton|Dialog|Chip|Table|OutlinedInput|NativeSelect)\b|@mui\/icons-material/

describe('start-up files stay within the bundle budget (spec 004, T027)', () => {
  it.each(STARTUP_FILES)('%s imports no screen-specific MUI component', (file) => {
    expect(readFileSync(join(process.cwd(), file), 'utf8')).not.toMatch(HEAVY)
  })
})
