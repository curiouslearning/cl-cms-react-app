import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Constitution V (v4.0.0): screens are styled with MUI and the theme only. Each file the MUI migration (spec 004) has
 * reached is checked for leftovers of the former stack: Tailwind class strings, `cn()`, and `lucide-react` icons.
 * T020 widens this to every source file once the migration is complete.
 */
const MIGRATED = [
  'src/app/layout/AppLayout.tsx',
  'src/app/layout/SideNav.tsx',
  'src/app/pages/NotFoundPage.tsx',
  'src/app/pages/RouteErrorPage.tsx',
  'src/features/auth/components/guards.tsx',
  'src/features/auth/components/ServerUnavailable.tsx',
  'src/features/auth/components/SignInPage.tsx',
  'src/features/languages/components/LanguagesPage.tsx',
  'src/features/languages/components/LanguageForm.tsx',
  'src/features/inventory/components/InventoryPage.tsx',
  'src/features/inventory/components/InventoryTree.tsx',
  'src/features/inventory/components/ItemLine.tsx',
  'src/features/inventory/components/PreviewThumb.tsx',
  'src/features/inventory/components/OrientationControl.tsx',
  'src/features/inventory/components/NotesDialog.tsx',
  'src/features/inventory/components/ChannelButton.tsx',
  'src/features/manifests/components/EntryParts.tsx',
  'src/features/manifests/components/EntryList.tsx',
  'src/features/manifests/components/LanguageChecklist.tsx',
  'src/features/manifests/components/ManifestContent.tsx',
  'src/features/manifests/components/ManifestEditor.tsx',
  'src/features/manifests/components/ManifestEditorPage.tsx',
  'src/features/manifests/components/ManifestListPage.tsx',
  'src/features/upload/components/UploadPage.tsx',
  'src/features/upload/components/ReserveCards.tsx',
  'src/features/upload/components/UploadCards.tsx',
  'src/features/publish/components/DeliveryBanner.tsx',
  'src/features/publish/components/PublishPage.tsx',
  'src/features/preview/components/PreviewDialog.tsx',
  'src/features/tokens/components/TokensPage.tsx',
  'src/features/tokens/components/TokenRevealDialog.tsx',
  'src/features/users/components/UsersPage.tsx',
]

describe('styling uses MUI only (spec 004)', () => {
  it.each(MIGRATED)('%s has no Tailwind classes, cn() or lucide icons', (file) => {
    const source = readFileSync(join(process.cwd(), file), 'utf8')
    expect(source).not.toMatch(/className=/)
    expect(source).not.toMatch(/\bcn\(/)
    expect(source).not.toMatch(/lucide-react/)
  })
})
