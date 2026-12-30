import { REVIEWER_ROLES, type AccessChange, type AuditEntry, type AuditOutcome, type AuditRecordType, type AuditVia, type UserAccess } from '@/shared/api'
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
  { id: 'review-assignment', label: 'Review assignments' },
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

/** A person's languages as a set, in the order of their codes. */
const sortedCodes = (held: UserAccess | null): readonly string[] => [...new Set(held?.reviewLanguages)].sort()

/** What a change did to a person's access (Git Issue 178). The API does not say whether someone added had been there before. */
export function accessText({ before, after }: AccessChange): string {
  if (before === null && after !== null) return 'Added, or added back'
  if (before !== null && after === null) return 'Removed'
  const role = before?.role !== after?.role
  const languages = sortedCodes(before).join() !== sortedCodes(after).join()
  if (role && languages) return 'Role and languages changed'
  if (role) return 'Role changed'
  return languages ? 'Languages changed' : 'No change'
}

/** The access a person had or has; their languages in the order of their codes, so the two sides compare. */
export function heldText(held: UserAccess | null, name: { readonly role: (role: string) => string; readonly language: (code: string) => string }): string {
  if (held === null) return 'No access'
  const role = name.role(held.role)
  if (held.reviewLanguages.length > 0) return `${role}: ${sortedCodes(held).map(name.language).join(', ')}`
  return REVIEWER_ROLES.some((r) => r === held.role) ? `${role}, no languages` : role
}

export const OUTCOMES: Readonly<Record<AuditOutcome, { readonly label: string; readonly tone: StatusTone }>> = {
  succeeded: { label: 'Succeeded', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  refused: { label: 'Refused', tone: 'amber' },
}
