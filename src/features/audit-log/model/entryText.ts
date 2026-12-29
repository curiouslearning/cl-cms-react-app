import type { AuditEntry, AuditOutcome, AuditRecordType, AuditVia } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

const ACTIONS: Readonly<Record<string, string>> = {
  publish: 'Publish',
  rollback: 'Rollback',
  promote: 'Promote to QA',
  demote: 'Move back to Development',
  change: 'Change',
}

/** What was done; a kind this version does not know keeps the API's name. */
export const actionText = (kind: string): string => ACTIONS[kind] ?? kind

/** The kinds of record the API knows (its `AuditRecordType`), by the menu's names where there is one, in its order. */
export const RECORD_TYPES: readonly { readonly id: AuditRecordType; readonly label: string }[] = [
  { id: 'language', label: 'Languages' },
  { id: 'library', label: 'Library and UI text' },
  { id: 'app', label: 'Game library' },
  { id: 'engine', label: 'Engines and slugs' },
  { id: 'content-item', label: 'Content versions' },
  { id: 'requirements', label: 'Asset requirements' },
  { id: 'manifest', label: 'Manifests' },
  { id: 'group', label: 'Groups' },
  { id: 'publish', label: 'Publish' },
  { id: 'token', label: 'MCP tokens' },
  { id: 'user', label: 'Users' },
]

export function recordText(recordType: string | null): string {
  if (recordType === null) return 'Not known'
  return RECORD_TYPES.find((r) => r.id === recordType)?.label ?? recordType
}

/** The line beside the action: a change's operation, a revision, or the languages; null when the entry has none. */
export function noteText({ change, revision, rollbackOf, languages }: Pick<AuditEntry, 'change' | 'revision' | 'rollbackOf' | 'languages'>): string | null {
  if (change) return change.operation
  if (revision !== null) return `Revision ${String(revision)}${rollbackOf === null ? '' : `, back to revision ${String(rollbackOf)}`}`
  return languages.length === 0 ? null : languages.join(', ')
}

const WAYS: Readonly<Record<AuditVia, string>> = {
  session: 'Signed in to the CMS',
  bearer: 'With a token, through the API',
  mcp: 'With a token, by an AI client (MCP)',
}

/** How a change was made. */
export const howText = (via: AuditVia): string => WAYS[via]

export const OUTCOMES: Readonly<Record<AuditOutcome, { readonly label: string; readonly tone: StatusTone }>> = {
  succeeded: { label: 'Succeeded', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  refused: { label: 'Refused', tone: 'amber' },
}
