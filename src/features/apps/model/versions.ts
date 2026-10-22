import type { SchemaSource, SchemaVersionSummary } from '@/shared/api'

const SOURCES: Readonly<Record<SchemaSource, string>> = {
  builder: 'Built in the CMS',
  'import-upload': 'Imported from a file',
  'import-app-url': 'Imported from the app URL',
  legacy: 'Imported from the stored schema',
}

/** Where a version came from, in words (with the address it was fetched from). */
export function sourceText(version: Pick<SchemaVersionSummary, 'source' | 'sourceUrl'>): string {
  return version.sourceUrl ? `${SOURCES[version.source]} (${version.sourceUrl})` : SOURCES[version.source]
}
