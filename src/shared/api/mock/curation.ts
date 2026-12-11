import type { ManifestsApi, TokensApi, UsersApi } from '../CmsApi'
import { ApiError } from '../errors'
import type {
  Manifest,
  ManifestDetail,
  ManifestDraft,
  ManifestEntry,
  ManifestSummary,
  ResolvedEntry,
  ResolvedPack,
} from '../types'
import { findCore, findEngine, findLanguage, lineage, newId, newUuid, type ItemRecord, type MockDb } from './db'
import { badRequest, notFound, type MockRuntime } from './runtime'

const PROTECTED_NAME = 'all-development'

const isProtected = (m: Pick<Manifest, 'type' | 'name'>) => m.type === 'other' && m.name === PROTECTED_NAME

// ── Manifest resolution ──────────────────────────────────────────────────────

function pickPack(
  db: MockDb,
  ref: Pick<ItemRecord, 'kind' | 'engineSlug' | 'bookSlug' | 'langCode'>,
  entry: ManifestEntry,
  pinned: number | null,
): ItemRecord | undefined {
  const versions = lineage(db, ref)
  if (pinned !== null) return versions.find((v) => v.version === pinned)
  return entry.channel === 'production' ? versions.find((v) => v.status === 'production') : versions[0]
}

export function resolveEntry(db: MockDb, entry: ManifestEntry): ResolvedEntry {
  const problems: string[] = []
  const packs: ResolvedPack[] = []
  const engine = findEngine(db, entry.engineSlug)
  const language = findLanguage(db, entry.langCode)
  const core = entry.bookSlug ? findCore(db, entry.engineSlug, entry.bookSlug) : undefined

  const add = (name: string, item: ItemRecord | undefined, missing: string) => {
    if (!item) {
      problems.push(missing)
      return
    }
    packs.push({ name, itemId: item.id, version: item.version, size: item.size, status: item.status })
  }

  if (!engine) {
    problems.push(`Unknown engine "${entry.engineSlug}"`)
  } else {
    const channel = entry.channel
    add('core', pickPack(db, { kind: 'engine', engineSlug: engine.slug, bookSlug: null, langCode: null }, entry, null), `No ${channel} engine runtime`)
    if (engine.hasCoreLevel) {
      if (!entry.bookSlug) {
        problems.push(`Engine "${engine.slug}" requires a core`)
      } else {
        const ref = { kind: 'core' as const, engineSlug: engine.slug, bookSlug: entry.bookSlug, langCode: null }
        add(`book-${entry.bookSlug}`, pickPack(db, ref, entry, null), `No ${channel} core pack for "${entry.bookSlug}"`)
      }
    }
    const langRef = { kind: 'lang' as const, engineSlug: engine.slug, bookSlug: entry.bookSlug, langCode: entry.langCode }
    const missingLang =
      entry.pinnedVersion !== null
        ? `Pinned version v${entry.pinnedVersion} of lang-${entry.langCode} is not stored`
        : `No ${channel} language pack for "${entry.langCode}"`
    add(`lang-${entry.langCode}`, pickPack(db, langRef, entry, entry.pinnedVersion), missingLang)
  }
  if (!language) problems.push(`Unknown language "${entry.langCode}"`)

  const defaultTitle = [engine?.title ?? entry.engineSlug, core?.title ?? entry.bookSlug, language?.displayName ?? entry.langCode]
    .filter(Boolean)
    .join(' — ')
  return {
    valid: problems.length === 0,
    development: entry.channel === 'development' || packs.some((p) => p.status === 'development'),
    problems,
    title: entry.title ?? defaultTitle,
    packs,
  }
}

function detail(db: MockDb, manifest: Manifest): ManifestDetail {
  return { manifest, resolved: manifest.entries.map((e) => resolveEntry(db, e)) }
}

function summarize(db: MockDb, m: Manifest): ManifestSummary {
  const resolved = m.entries.map((e) => resolveEntry(db, e))
  return {
    id: m.id,
    type: m.type,
    name: m.name,
    langCode: m.langCode,
    enabled: m.enabled,
    devOnly: m.type === 'other',
    entryCount: m.entries.length,
    devEntryCount: resolved.filter((r) => r.development).length,
    brokenEntryCount: resolved.filter((r) => !r.valid).length,
    updatedAt: m.updatedAt,
    updatedBy: m.updatedBy,
  }
}

function checkDraft(db: MockDb, draft: ManifestDraft, selfId: string | null): void {
  if (!draft.name.trim()) throw badRequest('Missing name')
  if (draft.type === 'language') {
    const lang = draft.langCode
    if (!lang) throw badRequest('Language manifests need a language code')
    // New language manifests, and a changed language, refuse a retired language; existing ones are untouched.
    const current = selfId === null ? undefined : db.manifests.find((m) => m.id === selfId)
    if (lang !== current?.langCode && findLanguage(db, lang)?.status === 'retired') {
      throw new ApiError(`Language "${lang}" is retired`, 409)
    }
    if (db.manifests.some((m) => m.id !== selfId && m.type === 'language' && m.langCode === lang)) {
      throw badRequest(`A manifest for language "${lang}" already exists`)
    }
    const stray = draft.entries.find((e) => e.langCode !== lang)
    if (stray) throw badRequest(`Entry ${stray.engineSlug} / ${stray.langCode} does not match the manifest language`)
  }
}

export function mockManifests(rt: MockRuntime): ManifestsApi {
  const find = (id: string) => rt.db.manifests.find((m) => m.id === id)
  const normalize = (draft: ManifestDraft): ManifestDraft => ({
    ...draft,
    name: draft.name.trim(),
    langCode: draft.type === 'language' ? draft.langCode : null,
  })
  return {
    list: () =>
      rt.call('signed-in', () =>
        [...rt.db.manifests]
          .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name))
          .map((m) => summarize(rt.db, m)),
      ),
    get: (id) =>
      rt.call('signed-in', () => {
        const manifest = find(id)
        if (!manifest) throw notFound('Not found')
        return detail(rt.db, manifest)
      }),
    create: (draft) =>
      rt.call('editor', () => {
        const clean = normalize(draft)
        checkDraft(rt.db, clean, null)
        const manifest: Manifest = { ...clean, id: newId(rt.db, 'mf'), updatedAt: rt.nowIso(), updatedBy: rt.actor() }
        rt.db.manifests.push(manifest)
        return detail(rt.db, manifest)
      }),
    update: (id, draft) =>
      rt.call('editor', () => {
        const index = rt.db.manifests.findIndex((m) => m.id === id)
        const current = rt.db.manifests[index]
        if (!current) throw badRequest('Manifest not found')
        if (isProtected(current)) throw badRequest('The all-development manifest is protected and cannot be edited')
        const clean = normalize(draft)
        checkDraft(rt.db, clean, id)
        const manifest: Manifest = { ...clean, id, updatedAt: rt.nowIso(), updatedBy: rt.actor() }
        rt.db.manifests[index] = manifest
        return detail(rt.db, manifest)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        const current = find(id)
        if (!current) throw badRequest('Manifest not found')
        if (isProtected(current)) throw badRequest('The all-development manifest is protected and cannot be deleted')
        rt.db.manifests = rt.db.manifests.filter((m) => m.id !== id)
        const fallback = rt.db.manifests.find(isProtected)?.id ?? null
        rt.db.users = rt.db.users.map((u) => (u.autoAddManifest === id ? { ...u, autoAddManifest: fallback } : u))
      }),
    validate: (entries) => rt.call('signed-in', () => entries.map((e) => resolveEntry(rt.db, e))),
    publicUrl: (id) => `/api/manifests/${encodeURIComponent(id)}`,
  }
}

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
        const token = `crmcp_${randomHex(48)}`
        const record = {
          id: newId(rt.db, 'tok'),
          ownerEmail: rt.user?.email ?? '',
          name,
          permission: input.permission,
          last4: token.slice(-4),
          createdAt: rt.nowIso(),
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

export function mockUsers(rt: MockRuntime): UsersApi {
  return {
    list: () => rt.call('admin', () => [...rt.db.users].sort((a, b) => a.email.localeCompare(b.email))),
    add: (input) =>
      rt.call('admin', () => {
        const email = input.email.trim().toLowerCase()
        if (!email) throw badRequest('Missing email')
        if (rt.db.users.some((u) => u.email === email)) throw new ApiError(`${email} is already on the allowlist`, 409)
        // Adding a deactivated user's email brings back the same row and id (API spec 037-user-ids).
        const removed = rt.db.removedUsers.find((u) => u.email === email)
        const user = {
          id: removed?.id ?? newUuid(rt.db),
          email,
          role: input.role,
          note: input.note.trim() || null,
          autoAddManifest: removed?.autoAddManifest ?? rt.db.manifests.find(isProtected)?.id ?? null,
          addedBy: rt.actor(),
          createdAt: rt.nowIso(),
        }
        rt.db.removedUsers = rt.db.removedUsers.filter((u) => u.email !== email)
        rt.db.users = [...rt.db.users, user]
      }),
    update: (email, patch) =>
      rt.call('admin', () => {
        const index = rt.db.users.findIndex((u) => u.email === email)
        const current = rt.db.users[index]
        if (!current) throw notFound('User not found')
        if (patch.autoAddManifest && !rt.db.manifests.some((m) => m.id === patch.autoAddManifest)) {
          throw badRequest('Unknown manifest')
        }
        const next = {
          ...current,
          ...(patch.role ? { role: patch.role } : {}),
          ...(patch.autoAddManifest !== undefined ? { autoAddManifest: patch.autoAddManifest || null } : {}),
        }
        rt.db.users[index] = next
        return next
      }),
    // Removing deactivates (API spec 037-user-ids): the user leaves the allowlist but keeps their id.
    remove: (email) =>
      rt.call('admin', () => {
        const user = rt.db.users.find((u) => u.email === email)
        if (!user) throw notFound('User not found')
        if (email === rt.actor()) throw badRequest('You cannot remove yourself')
        rt.db.users = rt.db.users.filter((u) => u.email !== email)
        rt.db.removedUsers = [...rt.db.removedUsers, user]
        rt.db.tokens = rt.db.tokens.filter((t) => t.ownerEmail !== email)
      }),
  }
}
