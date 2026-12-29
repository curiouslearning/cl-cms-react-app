import type { TokensApi, UsersApi } from '../CmsApi'
import { ApiError } from '../errors'
import { isReviewer, type AccessChange, type AllowedUser, type Role, type UserAccess } from '../types'
import { findLanguage, newId, newUuid, tokenExpiry } from './db'
import { badRequest, notFound, type MockRuntime } from './runtime'

// ── Tokens and users ─────────────────────────────────────────────────────────

function randomHex(length: number): string {
  let out = ''
  while (out.length < length) out += Math.floor(Math.random() * 16).toString(16)
  return out
}

export function mockTokens(rt: MockRuntime): TokensApi {
  const own = () => rt.db.tokens.filter((t) => t.ownerEmail === rt.user?.email)
  return {
    listOwn: () => rt.call('signed-in', () => [...own()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
    listAll: () =>
      rt.call('admin', () =>
        [...rt.db.tokens].sort((a, b) => a.ownerEmail.localeCompare(b.ownerEmail) || a.createdAt.localeCompare(b.createdAt)),
      ),
    create: (input) =>
      rt.call('signed-in', () => {
        const name = input.name.trim()
        if (name.length < 1 || name.length > 100) throw badRequest('Token name must be 1–100 characters')
        if (input.permission === 'edit' && rt.user?.role === 'contributor') {
          throw new ApiError('Contributors can only create upload tokens', 403)
        }
        const createdAt = rt.nowIso()
        const token = `crmcp_${randomHex(48)}`
        const record = {
          id: newId(rt.db, 'tok'),
          ownerEmail: rt.user?.email ?? '',
          name,
          permission: input.permission,
          last4: token.slice(-4),
          createdAt,
          expiresAt: tokenExpiry(createdAt),
        }
        rt.db.tokens.push(record)
        return { token, record }
      }),
    removeOwn: (id) =>
      rt.call('signed-in', () => {
        if (!own().some((t) => t.id === id)) throw notFound('Token not found')
        rt.db.tokens = rt.db.tokens.filter((t) => t.id !== id)
      }),
    removeAny: (id) =>
      rt.call('admin', () => {
        if (!rt.db.tokens.some((t) => t.id === id)) throw notFound('Token not found')
        rt.db.tokens = rt.db.tokens.filter((t) => t.id !== id)
      }),
  }
}

/** As the API refuses it (Git Issue 61): nobody gets a reviewer role, or a reviewer languages, while the setting is off. */
function requireReviewersEnabled(rt: MockRuntime): void {
  if (!rt.db.reviewersEnabled) throw badRequest('Reviewer accounts are not switched on in this environment')
}

/** What is stored for a role, as the API decides it (Git Issue 61): staff have no review languages. */
function reviewLanguagesFor(rt: MockRuntime, role: Role, given: readonly string[]): readonly string[] {
  if (!isReviewer(role)) {
    if (given.length > 0) throw badRequest('Only a reviewer has review languages')
    return []
  }
  for (const code of given) if (!findLanguage(rt.db, code)) throw badRequest(`Unknown language "${code}"`)
  return [...given]
}

const accessOf = ({ role, reviewLanguages }: AllowedUser): UserAccess => ({ role, reviewLanguages })

/** The access a stored change gave or took, as the API works it out; null when it did neither. The order of languages is no change. */
function accessChange(before: AllowedUser | null, after: AllowedUser | null): AccessChange | null {
  const languagesOf = (user: AllowedUser | null) => [...(user?.reviewLanguages ?? [])].sort().join()
  const same = before?.role === after?.role && languagesOf(before) === languagesOf(after)
  return same ? null : { before: before && accessOf(before), after: after && accessOf(after) }
}

/** The audit entry of a change of a person (Git Issue 178): it names them by id. In front, so it is the newest of its moment. */
function recordUserChange(rt: MockRuntime, operation: string, status: number, id: string, access: AccessChange | null): void {
  const email = rt.actor() ?? ''
  rt.db.auditEntries = [
    {
      id: newId(rt.db, 'audit'),
      kind: 'change',
      outcome: 'succeeded',
      at: rt.nowIso(),
      actor: { userId: rt.db.users.find((u) => u.email === email)?.id ?? '', email },
      revision: null,
      rollbackOf: null,
      languages: [],
      manifests: [],
      reason: null,
      change: { via: 'session', operation, path: operation.slice(operation.indexOf(' ') + 1), records: [id], status, tokenId: null, access },
      recordType: 'user',
    },
    ...rt.db.auditEntries,
  ]
}

export function mockUsers(rt: MockRuntime): UsersApi {
  return {
    // Every user, active and deactivated, by email (Git Issue 117, as GET /api/users?status=all).
    list: () => rt.call('admin', () => [...rt.db.users, ...rt.db.removedUsers].sort((a, b) => a.email.localeCompare(b.email))),
    add: (input) =>
      rt.call('admin', () => {
        const email = input.email.trim().toLowerCase()
        if (!email) throw badRequest('Missing email')
        if (isReviewer(input.role)) requireReviewersEnabled(rt)
        if (rt.db.users.some((u) => u.email === email)) throw new ApiError(`${email} is already on the allowlist`, 409)
        // Adding a deactivated user's email brings back the same row and id (API spec 037-user-ids).
        const removed = rt.db.removedUsers.find((u) => u.email === email)
        const user = {
          id: removed?.id ?? newUuid(rt.db),
          email,
          role: input.role,
          note: input.note.trim() || null,
          addedBy: rt.actor(),
          createdAt: rt.nowIso(),
          status: 'active' as const,
          deactivatedAt: null,
          reviewLanguages: reviewLanguagesFor(rt, input.role, input.reviewLanguages ?? []),
        }
        rt.db.removedUsers = rt.db.removedUsers.filter((u) => u.email !== email)
        rt.db.users = [...rt.db.users, user]
        recordUserChange(rt, 'POST /api/users', 201, user.id, accessChange(null, user))
      }),
    update: (email, patch) =>
      rt.call('admin', () => {
        const index = rt.db.users.findIndex((u) => u.email === email)
        const current = rt.db.users[index]
        if (!current) throw notFound('User not found')
        // As the API: admins cannot demote themselves, which could lock the last admin out of user management.
        if (email === rt.actor() && patch.role !== undefined && patch.role !== 'admin') throw badRequest('You cannot change your own admin role')
        if (patch.expectedRole !== undefined && patch.expectedRole !== current.role) {
          throw new ApiError(`The role of ${email} was changed by someone else; reload and try again`, 409)
        }
        if (patch.expectedReviewLanguages !== undefined && [...patch.expectedReviewLanguages].sort().join() !== [...current.reviewLanguages].sort().join()) {
          throw new ApiError(`The languages of ${email} were changed by someone else; reload and try again`, 409)
        }
        const role = patch.role ?? current.role
        // Another reviewer role, or a language they do not have yet; taking either away is always allowed.
        const adds = role !== current.role || (patch.reviewLanguages ?? []).some((code) => !current.reviewLanguages.includes(code))
        if (isReviewer(role) && adds) requireReviewersEnabled(rt)
        // Kept only from reviewer to reviewer, when the change names none; a change to staff clears them.
        const keeps = isReviewer(current.role) && isReviewer(role)
        const reviewLanguages = reviewLanguagesFor(rt, role, patch.reviewLanguages ?? (keeps ? current.reviewLanguages : []))
        // Becoming a reviewer, or staff again, ends the tokens from before.
        if (isReviewer(current.role) !== isReviewer(role)) rt.db.tokens = rt.db.tokens.filter((t) => t.ownerEmail !== email)
        const next = { ...current, role, reviewLanguages }
        rt.db.users[index] = next
        recordUserChange(rt, 'PATCH /api/users/{email}', 200, next.id, accessChange(current, next))
        return next
      }),
    // Removing deactivates (API spec 037-user-ids): the user leaves the allowlist but keeps their id.
    remove: (email) =>
      rt.call('admin', () => {
        const user = rt.db.users.find((u) => u.email === email)
        if (!user) throw notFound('User not found')
        if (email === rt.actor()) throw badRequest('You cannot remove yourself')
        rt.db.users = rt.db.users.filter((u) => u.email !== email)
        rt.db.removedUsers = [...rt.db.removedUsers, { ...user, status: 'deactivated', deactivatedAt: rt.nowIso() }]
        rt.db.tokens = rt.db.tokens.filter((t) => t.ownerEmail !== email)
        recordUserChange(rt, 'DELETE /api/users/{email}', 204, user.id, accessChange(user, null))
      }),
  }
}
