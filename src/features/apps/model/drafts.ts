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
  generated: 'generated from another language’s version',
}

/**
 * Who wrote a draft, in words (Git Issue 55, review), from its source: generated from another language's version by a
 * person or a token's owner, else written with an AI client's token; an older API sends no source.
 */
export function draftAuthor(draft: { readonly createdBy: string; readonly source: ContentVersionSource | null }): string {
  if (draft.source === null) return `written by ${draft.createdBy}`
  return draft.source === 'generated' ? `generated from another language’s version by ${draft.createdBy}` : `written by an AI client with ${draft.createdBy}’s token`
}

/** How a version was made. */
export function sourceWords(source: ContentVersionSource): string {
  return SOURCES[source]
}

/** One pending draft: its revision, who wrote it (from its source, Git Issue 55), and that the app is not served it. */
export function draftLine(draft: Pick<DraftContentVersion, 'schemaVersion' | 'schemaRevision' | 'createdBy' | 'source'>): string {
  return `Draft for ${draft.schemaVersion} (revision ${String(draft.schemaRevision)}), ${draftAuthor(draft)}. The app is not served it until an editor accepts it.`
}

/** Where a draft came from (its version knows its source): generated from another language's version (Git Issue 55), else an AI client. */
export function draftOrigin(v: Pick<ContentVersionSummary, 'source'>): string {
  return v.source === 'generated' ? 'generated from another language’s version' : 'written by an AI client'
}

/** A draft version's description in its dialog. */
export function draftDescription(v: Pick<ContentVersionSummary, 'source' | 'draftStatus' | 'reviewedBy' | 'live' | 'served'>): string {
  const state = versionStateWords(v)
  return v.source === 'generated' ? `A draft generated from another language’s version (${state}): never served to the app.` : `An AI client’s draft (${state}): never served to the app.`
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

/** The contents table's mark of a proposed document, from its draft's source (an older API sends none). */
export function proposedMark(source: ContentVersionSource | null): string {
  if (source === null) return 'Proposed, waiting for review'
  return source === 'generated' ? 'Generated from another language’s version, waiting for review' : 'Proposed by an AI client, waiting for review'
}
