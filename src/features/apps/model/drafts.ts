import type { ContentVersionSource, ContentVersionSummary, DraftContentVersion } from '@/shared/api'

/**
 * Drafts in words (Git Issue 120): a version an AI client wrote (an MCP tool or a bearer token) waits, never live or
 * served, until a signed-in editor accepts or discards it.
 */

const SOURCES: Readonly<Record<ContentVersionSource, string>> = {
  editor: 'saved by an editor',
  're-resolve': 're-resolved',
  adopted: 'adopted from the stored document',
  accepted: 'accepted from a draft',
  generated: 'generated from the library',
}

/** How a version was made. */
export function sourceWords(source: ContentVersionSource): string {
  return SOURCES[source]
}

/** One pending draft: its revision, whose token wrote it, and that the app is not served it. */
export function draftLine(draft: Pick<DraftContentVersion, 'schemaVersion' | 'schemaRevision' | 'createdBy'>): string {
  return `Draft for ${draft.schemaVersion} (revision ${String(draft.schemaRevision)}), written by an AI client with ${draft.createdBy}'s token. The app is not served it until an editor accepts it.`
}

/** A version's state in the history: a draft by its status, any other version by served, live or superseded. */
export function versionStateWords(v: Pick<ContentVersionSummary, 'draftStatus' | 'reviewedBy' | 'live' | 'served'>): string {
  switch (v.draftStatus) {
    case null:
      return v.served ? 'served' : v.live ? 'live' : 'superseded'
    case 'pending':
      return 'draft, waiting for review'
    case 'accepted':
      return `draft, accepted by ${v.reviewedBy ?? 'an editor'}`
    case 'discarded':
      return `draft, discarded by ${v.reviewedBy ?? 'an editor'}`
    case 'superseded':
      return 'draft, replaced by a newer draft'
    default: {
      const unknown: never = v.draftStatus
      return unknown
    }
  }
}
