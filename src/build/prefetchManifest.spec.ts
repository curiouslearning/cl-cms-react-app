import { PREFETCH_TARGETS, prefetchManifest, type ManifestChunk } from './prefetchManifest'

const chunk = (fileName: string, imports: string[] = [], facadeModuleId: string | null = null): ManifestChunk => ({
  fileName,
  imports,
  facadeModuleId,
  isDynamicEntry: facadeModuleId !== null,
})

describe('prefetch manifest (spec 004, T049)', () => {
  it('warms no old Manifests section (spec 044, US2)', () => {
    expect(PREFETCH_TARGETS).not.toHaveProperty('/manifests')
    expect(Object.values(PREFETCH_TARGETS).some((file) => file.includes('features/manifests'))).toBe(false)
  })

  it('lists each target’s lazy chunk and the chunks it imports statically, by built file name', () => {
    const manifest = prefetchManifest(
      [
        chunk('assets/index-1.js', ['assets/react-2.js']),
        chunk('assets/react-2.js'),
        chunk('assets/languages-3.js', ['assets/react-2.js', 'assets/ui-4.js'], 'C:/app/src/features/languages/index.ts'),
        chunk('assets/ui-4.js', ['assets/react-2.js']),
        chunk('assets/confirm-dialog-5.js', [], '/app/src/shared/ui/confirm-dialog.tsx'),
      ],
      { '/languages': 'src/features/languages/index.ts', confirm: 'src/shared/ui/confirm-dialog.tsx', '/users': 'src/features/users/index.ts' },
    )
    expect(manifest).toEqual({
      '/languages': ['assets/languages-3.js', 'assets/react-2.js', 'assets/ui-4.js'],
      confirm: ['assets/confirm-dialog-5.js'],
    })
  })

  it('hints the Firebase SDK chunk for Google sign-in (spec 010, research R3)', () => {
    const manifest = prefetchManifest([
      chunk('assets/index-1.js'),
      chunk('assets/sdk-7.js', [], '/app/src/shared/api/firebase/sdk.ts'),
    ])
    expect(manifest['google-sign-in']).toEqual(['assets/sdk-7.js'])
  })
})
