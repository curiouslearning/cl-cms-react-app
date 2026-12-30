/**
 * The prefetch manifest (spec 004, T049): for each prefetch target (a section, the confirmation dialog), the built
 * files to hint with `<link rel="prefetch">`: its lazy chunk and every chunk that chunk imports statically. The Vite
 * build writes it to `prefetch.json` (`vite.config.ts`). Prefetching reads it instead of calling `import()`, because a
 * failed dynamic import stays failed for that URL until the page is reloaded.
 *
 * Plain, erasable TypeScript with no imports, so `vite.config.ts` loads it and Jest tests it.
 */

export interface ManifestChunk {
  readonly fileName: string
  readonly imports: readonly string[]
  readonly facadeModuleId: string | null
  readonly isDynamicEntry: boolean
}

/** Prefetch keys and the source module (project-relative) whose lazy chunk they warm. */
export const PREFETCH_TARGETS: Readonly<Record<string, string>> = {
  confirm: 'src/shared/ui/confirm-dialog.tsx',
  '/': 'src/features/home/index.ts',
  '/languages': 'src/features/languages/index.ts',
  '/library': 'src/features/library/index.ts',
  '/ui-text': 'src/features/ui-text/index.ts',
  '/review-assignments': 'src/features/review-assignments/index.ts',
  '/inventory': 'src/features/inventory/index.ts',
  '/upload': 'src/features/upload/index.ts',
  '/manifests': 'src/features/manifests/index.ts',
  '/groups': 'src/features/groups/index.ts',
  '/publish': 'src/features/publish/components/PublishPage.tsx',
  '/apps': 'src/features/apps/index.ts',
  '/activity-library': 'src/features/activity-library/index.ts',
  '/tokens': 'src/features/tokens/index.ts',
  '/users': 'src/features/users/index.ts',
  '/audit-log': 'src/features/audit-log/index.ts',
  // The Firebase SDK, hinted while a Firebase server's sign-in page shows Google sign-in (spec 010, research R3).
  'google-sign-in': 'src/shared/api/firebase/sdk.ts',
}

export function prefetchManifest(
  chunks: readonly ManifestChunk[],
  targets: Readonly<Record<string, string>> = PREFETCH_TARGETS,
): Record<string, string[]> {
  const byFile = new Map(chunks.map((c) => [c.fileName, c]))
  const withStaticImports = (fileName: string): string[] => {
    const files: string[] = []
    const pending = [fileName]
    while (pending.length > 0) {
      const file = pending.shift()
      if (file === undefined || files.includes(file)) continue
      files.push(file)
      pending.push(...(byFile.get(file)?.imports ?? []))
    }
    return [files[0] ?? fileName, ...files.slice(1).sort()]
  }
  const manifest: Record<string, string[]> = {}
  for (const [key, module] of Object.entries(targets)) {
    const target = chunks.find((c) => c.isDynamicEntry && c.facadeModuleId?.replaceAll('\\', '/').endsWith(`/${module}`))
    if (target) manifest[key] = withStaticImports(target.fileName)
  }
  return manifest
}
