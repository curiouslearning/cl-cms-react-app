import type { ContentSummary, OutdatedReason, PublicStatus, ReferenceKind } from '@/shared/api'

/**
 * Content flags in words (spec 013, US6; contract v5 §9, §6.6). Pure: the table and the content page show them.
 */

export interface Flag {
  readonly key: 'schema' | 'references' | 'previous-release' | 'public'
  readonly label: string
  readonly tone: 'warning' | 'destructive' | 'default'
}

const PUBLIC: Readonly<Record<Exclude<PublicStatus, 'served'>, Flag>> = {
  'missing-version': { key: 'public', label: 'Not published: no version for the active schema', tone: 'destructive' },
  'not-resolved': { key: 'public', label: 'Not published: references never resolved', tone: 'destructive' },
  legacy: { key: 'public', label: 'Legacy document', tone: 'default' },
}

/** A content's badges, most important first. */
export function contentFlags(content: Pick<ContentSummary, 'schemaOutdated' | 'referencesOutdated' | 'previousReleaseEdit' | 'publicStatus'>): Flag[] {
  return [
    ...(content.publicStatus === 'served' ? [] : [PUBLIC[content.publicStatus]]),
    ...(content.schemaOutdated ? [{ key: 'schema', label: 'Schema outdated', tone: 'warning' } as const] : []),
    ...(content.referencesOutdated ? [{ key: 'references', label: 'References outdated', tone: 'warning' } as const] : []),
    ...(content.previousReleaseEdit ? [{ key: 'previous-release', label: 'Edited by the previous release', tone: 'warning' } as const] : []),
  ]
}

/** Why Launch can't open a content: the app would get a 409 (contract §10, US6 scenario 5); `null` when it can. */
export function launchBlocked(status: PublicStatus): string | null {
  switch (status) {
    case 'missing-version':
      return 'It has no version for the active schema version, so the app gets nothing to load.'
    case 'not-resolved':
      return 'Its references were never resolved, so the app gets nothing to load. Re-resolve it first.'
    case 'served':
    case 'legacy':
      return null
    default: {
      const unknown: never = status
      return unknown
    }
  }
}

export const KIND_NAMES: Readonly<Record<ReferenceKind, string>> = { grapheme: 'Grapheme', word: 'Word', sound: 'Sound', syllable: 'Syllable', sentence: 'Sentence' }

/** An outdated reference's reason in words (US6 scenario 3). */
export const REASONS: Readonly<Record<OutdatedReason, string>> = {
  changed: 'changed since it was resolved',
  missing: 'no longer exists',
  'wrong-language': 'belongs to another language',
  'snapshot-stale': 'not resolved since the last edit',
}
