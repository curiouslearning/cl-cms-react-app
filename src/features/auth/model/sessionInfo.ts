import type { SessionInfo, SessionUser } from '@/shared/api'

import { normalizeRole } from './permissions'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function readUser(value: unknown): SessionUser | null | undefined {
  if (value === null) return null
  if (!isRecord(value) || typeof value['email'] !== 'string' || value['email'] === '') return undefined
  return {
    email: value['email'],
    name: optionalString(value['name']),
    picture: optionalString(value['picture']),
    role: normalizeRole(typeof value['role'] === 'string' ? value['role'] : null),
    ...(value['canAddReviewers'] === true ? { canAddReviewers: true as const } : {}),
    ...(value['canUseReviewAssignments'] === true ? { canUseReviewAssignments: true as const } : {}),
  }
}

/**
 * Checks a session answer before trusting it. A malformed answer (not an object, `configured` missing, a user without
 * an email) returns `null`: it must not be read as "signed out" (FR-001).
 */
export function readSessionInfo(value: unknown): SessionInfo | null {
  if (!isRecord(value) || typeof value['configured'] !== 'boolean') return null
  const user = readUser(value['user'])
  if (user === undefined) return null
  return { configured: value['configured'], user }
}
