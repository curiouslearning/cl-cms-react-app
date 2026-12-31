import type { ContentApi, LanguagesApi, SessionApi, SlugsApi, UploadsApi } from '../CmsApi'
import { ApiError } from '../errors'
import { signInWithGoogle } from '../googleSignIn'
import type { DeleteVersionResult, InventoryItem, ItemKind, Orientation, RequirementsUploadNotice, SchemaUploadNotice, SignInMethod, VersionProvenance } from '../types'
import type { LanguageDirection, LanguageScript } from '../types'
import { LANGUAGE_DIRECTIONS, LANGUAGE_SCRIPTS, LANGUAGE_STATUSES, ORIENTATIONS } from '../types'
import {
  countGames,
  findCore,
  findEngine,
  findLanguage,
  newUuid,
  lineage,
  manifestsPinning,
  newId,
  toInventoryItem,
  toLanguage,
  withCounts,
  type ItemRecord,
  type MockDb,
} from './db'
import { allowedTransitionsOf } from './languageStatus'
import { appContentUsage } from './apps'
import { MOCK_FIREBASE_CONFIG, type FakeGoogle } from './fakeGoogle'
import { ensureLanguageManifests } from './gameManifests'
import { buildLanguageApps } from './languageApps'
import { fingerprint } from './library'
import { shippedVersion } from './revisions'
import { lexiconUsage } from './lexicon'
import { badRequest, notFound, SLUG_PATTERN, type MockRuntime } from './runtime'


/**
 * The session, signed in through the role picker or, when the mock reports the Firebase provider, through the fake
 * Google sign-in and the same flow the HTTP client uses (spec 010, FR-010). `signIn` follows the provider.
 */
export function mockSession(rt: MockRuntime, google: FakeGoogle): SessionApi {
  const byRole: SignInMethod = {
    kind: 'mock',
    signInAs: (role) => rt.call('public', () => ({ configured: rt.db.session.configured, user: rt.signInAs(role) })),
  }
  const byGoogle: SignInMethod = {
    kind: 'google',
    signIn: () =>
      signInWithGoogle(google, MOCK_FIREBASE_CONFIG, (idToken) =>
        rt.call('public', () => ({ configured: rt.db.session.configured, user: rt.signInWithGoogleToken(idToken) })),
      ),
  }
  return {
    getSession: () => rt.call('public', () => ({ configured: rt.db.session.configured, user: rt.user })),
    // Like the HTTP client: the session ends, then the (fake) Google sign-in (spec 010, research R8).
    async signOut() {
      try {
        await rt.call('public', () => rt.signOut())
      } finally {
        await google.signOut()
      }
    },
    get signIn(): SignInMethod {
      return rt.db.session.provider === 'firebase' ? byGoogle : byRole
    },
  }
}

/** The language the template seeding copies from. */
const TEMPLATE_LANGUAGE = 'en'

const CREATE_KEYS = ['code', 'displayName', 'displayNameNative', 'description', 'script', 'direction']
const UPDATE_KEYS = CREATE_KEYS.filter((k) => k !== 'code')

/** Like the API's strict body schemas: any other key (for example `status`) is a 400. */
function rejectUnknownKeys(input: object, allowed: readonly string[]): void {
  const extra = Object.keys(input).filter((k) => !allowed.includes(k))
  if (extra.length) throw badRequest(`Unrecognized key${extra.length === 1 ? '' : 's'}: ${extra.join(', ')}`)
}

function checkScript(script: string | undefined): LanguageScript {
  if (script === undefined) return 'Latin'
  const match = LANGUAGE_SCRIPTS.find((s) => s === script)
  if (!match) throw badRequest(`Script must be one of ${LANGUAGE_SCRIPTS.join(', ')}`)
  return match
}

function checkDirection(direction: string | undefined): LanguageDirection {
  if (direction === undefined) return 'ltr'
  const match = LANGUAGE_DIRECTIONS.find((d) => d === direction)
  if (!match) throw badRequest(`Direction must be one of ${LANGUAGE_DIRECTIONS.join(', ')}`)
  return match
}

export function mockLanguages(rt: MockRuntime): LanguagesApi {
  const sorted = () => [...rt.db.languages].sort((a, b) => a.code.localeCompare(b.code))
  return {
    list: (query) =>
      rt.call('signed-in', () => {
        const wanted = query?.status
        for (const status of wanted ?? []) {
          if (!LANGUAGE_STATUSES.includes(status)) throw badRequest(`Unknown status "${String(status)}"`)
        }
        return sorted()
          .filter((l) => !wanted || wanted.includes(l.status))
          .map((l) => toLanguage(rt.db, l))
      }),
    listWithCounts: () => rt.call('signed-in', () => sorted().map((l) => withCounts(rt.db, l))),
    create: (input) =>
      rt.call('editor', () => {
        rejectUnknownKeys(input, CREATE_KEYS)
        const code = input.code.trim().toLowerCase()
        const displayName = input.displayName.trim()
        if (!SLUG_PATTERN.test(code)) throw badRequest('Lang code must be lowercase letters, digits and dashes')
        if (!displayName) throw badRequest('Display name is required')
        if (findLanguage(rt.db, code)) throw badRequest(`Language "${code}" already exists`)
        const script = checkScript(input.script)
        const direction = checkDirection(input.direction)
        rt.db.languages.push({
          code,
          displayName,
          displayNameNative: input.displayNameNative.trim() || displayName,
          description: input.description.trim(),
          status: 'draft',
          script,
          direction,
          createdAt: rt.nowIso(),
        })
      }),
    update: (code, input) =>
      rt.call('editor', () => {
        rejectUnknownKeys(input, UPDATE_KEYS)
        const index = rt.db.languages.findIndex((l) => l.code === code)
        const current = rt.db.languages[index]
        if (!current) throw badRequest(`Language "${code}" not found`)
        rt.db.languages[index] = {
          ...current,
          displayName: input.displayName.trim() || current.displayName,
          displayNameNative: input.displayNameNative.trim() || current.displayNameNative,
          description: input.description.trim(),
          script: input.script === undefined ? current.script : checkScript(input.script),
          direction: input.direction === undefined ? current.direction : checkDirection(input.direction),
        }
      }),
    setStatus: (code, status) =>
      rt.call('editor', () => {
        const index = rt.db.languages.findIndex((l) => l.code === code)
        const current = rt.db.languages[index]
        if (!current) throw notFound(`Language "${code}" not found`)
        if (!LANGUAGE_STATUSES.includes(status)) {
          throw new ApiError(`Unknown status "${String(status)}"`, 400, { code: 'VALIDATION_ERROR' })
        }
        const allowed = allowedTransitionsOf(current.status)
        if (!allowed.includes(status)) {
          throw new ApiError(`Cannot change language "${code}" from ${current.status} to ${status}`, 409, {
            code: 'INVALID_TRANSITION',
            details: { from: current.status, to: status, allowed },
          })
        }
        const next = { ...current, status }
        rt.db.languages[index] = next
        return toLanguage(rt.db, next)
      }),
    seedFromTemplate: (code) =>
      rt.call('editor', () => {
        const target = findLanguage(rt.db, code)
        if (!target) throw notFound(`Language "${code}" not found`)
        if (target.status !== 'draft') throw new ApiError(`Language "${code}" is not in setup`, 409)
        if (code === TEMPLATE_LANGUAGE || !findLanguage(rt.db, TEMPLATE_LANGUAGE)) return { words: 0, sentences: 0 }
        const now = rt.nowIso()
        const words = new Set(rt.db.words.filter((w) => w.languageCode === code).map((w) => w.text))
        const sentences = new Set(rt.db.sentences.filter((s) => s.languageCode === code).map((s) => s.text))
        let createdWords = 0
        let createdSentences = 0
        for (const w of rt.db.words.filter((x) => x.languageCode === TEMPLATE_LANGUAGE)) {
          if (words.has(w.text)) continue
          words.add(w.text)
          rt.db.words.push({
            id: newUuid(rt.db),
            languageCode: code,
            text: w.text,
            audio: null,
            gloss: w.text,
            tags: [...new Set([...w.tags, 'template'])],
            segments: [],
            createdAt: now,
            updatedAt: now,
          })
          createdWords += 1
        }
        for (const s of rt.db.sentences.filter((x) => x.languageCode === TEMPLATE_LANGUAGE)) {
          if (sentences.has(s.text)) continue
          sentences.add(s.text)
          rt.db.sentences.push({ id: newUuid(rt.db), languageCode: code, text: s.text, gloss: s.text, audio: null, createdAt: now, updatedAt: now })
          createdSentences += 1
        }
        return { words: createdWords, sentences: createdSentences }
      }),
    remove: (code) =>
      rt.call('editor', () => {
        const language = findLanguage(rt.db, code)
        if (!language) throw badRequest(`Language "${code}" not found`)
        const games = countGames(rt.db, code)
        if (games > 0) {
          // The API still words its refusal with the old channels (its part 2 of #45 changes it).
          const production = countGames(rt.db, code, 'production')
          throw badRequest(
            `Language "${code}" has content (${production} production, ${games - production} development) and cannot be deleted; retire it instead`,
          )
        }
        // Contract v1 (spec 007) extends the server's guard: a language with graphemes, phonemes or words → 409.
        const lexicon = lexiconUsage(rt.db, code)
        if (lexicon) throw new ApiError(`Language "${code}" has ${lexicon} and cannot be deleted; retire it instead`, 409)
        // Spec 008: app contents reference their language too.
        const contents = appContentUsage(rt.db, code)
        if (contents) {
          throw new ApiError(`Language "${code}" is used by ${String(contents)} app content${contents === 1 ? '' : 's'} and cannot be deleted; retire it instead`, 409)
        }
        // Git Issue 39: recordings are never deleted, so neither is their language.
        if (rt.db.audioVersions.some((v) => v.languageCode === code)) {
          throw new ApiError('This language has recordings that are kept; it cannot be deleted; retire it instead', 409)
        }
        // Git Issue 58: neither are library snapshots.
        if (rt.db.snapshots.some((s) => s.languageCode === code)) {
          throw new ApiError(
            `Language "${code}" has library snapshots, which are never deleted (a Publish takes one), so it can only be retired, not deleted; retire it instead`,
            409,
          )
        }
        rt.db.languages = rt.db.languages.filter((l) => l.code !== code)
        // Git Issue 61: it leaves every reviewer's list with it, so a later language of the same code is nobody's.
        const without = <T extends { readonly reviewLanguages: readonly string[] }>(user: T): T => ({ ...user, reviewLanguages: user.reviewLanguages.filter((c) => c !== code) })
        rt.db.users = rt.db.users.map(without)
        rt.db.removedUsers = rt.db.removedUsers.map(without)
      }),
  }
}

/** The number of the published revision with the highest number; 0 when none is published. */
function liveRevisionNumber(db: MockDb): number {
  return Math.max(0, ...db.revisions.list.filter((r) => r.state === 'published').map((r) => r.number))
}

function findItem(db: MockDb, id: string): ItemRecord {
  const item = db.items.find((i) => i.id === id)
  if (!item) throw notFound('Content item not found')
  return item
}

function mockIconUrl(id: string): string {
  const hue = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="hsl(${hue} 60% 55%)"/><circle cx="17" cy="15" r="6" fill="white" opacity=".85"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function normalizeOrientation(value: string): Orientation {
  return ORIENTATIONS.find((o) => o === value) ?? 'portrait'
}

export function mockContent(rt: MockRuntime): ContentApi {
  return {
    inventory: () =>
      rt.call('signed-in', () => {
        // Git Issue 148: each version names the manifests that pin it; the API's start-up step has made them by then.
        ensureLanguageManifests(rt.db, rt.nowIso())
        return [...rt.db.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((i) => toInventoryItem(rt.db, i))
      }),
    item: (itemId) => rt.call('signed-in', () => toInventoryItem(rt.db, findItem(rt.db, itemId))),
    // Git Issue 58: people are ids and roles only.
    provenance: (itemId, options = {}) =>
      rt.call('signed-in', (): VersionProvenance => {
        const { id, createdAt, uploadedBy, uploadedRole, sha256 } = findItem(rt.db, itemId)
        const userId = [...rt.db.users, ...rt.db.removedUsers].find((u) => u.email === uploadedBy)?.id ?? null
        return {
          origin: { uploadedAt: createdAt, uploadedBy: uploadedBy === null ? null : { userId, role: uploadedRole ?? null }, sha256: sha256 ?? null },
          published: shippedVersion(rt.db, id, options),
        }
      }),
    engines: () => rt.call('signed-in', () => [...rt.db.engines].sort((a, b) => a.slug.localeCompare(b.slug))),
    setOrientation: (engineSlug, orientation) =>
      rt.call('editor', () => {
        const index = rt.db.engines.findIndex((e) => e.slug === engineSlug)
        const engine = rt.db.engines[index]
        if (!engine) throw notFound('Engine not found')
        const next = normalizeOrientation(orientation)
        rt.db.engines[index] = { ...engine, orientation: next }
        return next
      }),
    setCacheable: (engineSlug, cacheable) =>
      rt.call('editor', () => {
        const index = rt.db.engines.findIndex((e) => e.slug === engineSlug)
        const engine = rt.db.engines[index]
        if (!engine) throw notFound('Engine not found')
        rt.db.engines[index] = { ...engine, cacheable }
        return cacheable
      }),
    // Spec 023 (CLT-213): a version the live revision uses is refused unless forced, as the API does.
    deleteVersion: (itemId, options = {}) =>
      rt.call('editor', (): DeleteVersionResult => {
        const item = findItem(rt.db, itemId)
        // Git Issue 123: a version a manifest pins is refused, `force` or not, before the live check (as the API).
        const manifests = manifestsPinning(rt.db, item.id)
        if (manifests.length > 0) {
          throw new ApiError(`Version ${String(item.version)} is pinned by ${manifests.map((m) => m.name).join(', ')}. Move the pin first.`, 409, {
            code: 'VERSION_IS_PINNED',
            details: { manifests },
          })
        }
        const live = rt.db.revisions.liveItemIds.includes(item.id)
        if (live && !options.force) {
          const liveRevision = liveRevisionNumber(rt.db)
          throw new ApiError(
            `Version ${String(item.version)} is used by the live revision ${String(liveRevision)}. Publish without it first, or delete it with force=true and publish again.`,
            409,
            { code: 'VERSION_IS_LIVE', details: { liveRevision } },
          )
        }
        rt.db.items = rt.db.items.filter((i) => i.id !== item.id)
        rt.db.revisions.liveItemIds = rt.db.revisions.liveItemIds.filter((id) => id !== item.id)
        if (!live) return { kind: 'deleted' }
        return {
          kind: 'deleted-live',
          message: `Version ${String(item.version)} was deleted, but the live revision still uses it. Publish again so app users stop using it; its public files are kept until no recent revision uses them.`,
        }
      }),
    updateNotes: (itemId, versionNotes) =>
      rt.call('editor', () => {
        const item = findItem(rt.db, itemId)
        item.versionNotes = versionNotes.trim()
        return item.versionNotes
      }),
    iconUrl: mockIconUrl,
    previewInfo: (itemId) =>
      rt.call('signed-in', () => {
        const item = findItem(rt.db, itemId)
        if (item.kind !== 'lang') throw badRequest('Preview is only available for language packs')
        const engine = findEngine(rt.db, item.engineSlug)
        if (!engine) throw badRequest('No engine runtime available for this language pack')
        const title = [engine.title, item.bookSlug, item.langCode].filter(Boolean).join(' — ')
        const query = new URLSearchParams({ title, orientation: engine.orientation })
        return {
          title,
          orientation: engine.orientation,
          entryUrl: `${rt.options.assetBase}mock-preview.html?${query.toString()}`,
        }
      }),
    draftPreviewInfo: (langCode, appKey, contentId) =>
      rt.call('signed-in', () => {
        const language = findLanguage(rt.db, langCode)
        const app = language && buildLanguageApps(rt.db, langCode, rt.nowIso()).apps.find((a) => a.appKey === appKey)
        if (!language || !app) throw notFound(`Language ${langCode} has no app ${appKey}`)
        const engine = findEngine(rt.db, app.engineSlug)
        if (!engine || !app.packs.some((p) => p.kind === 'engine')) throw new ApiError(`${app.title} cannot be played: its engine pack is missing`, 409, { code: 'CONFLICT' })
        const schemaApp = rt.db.apps.find((a) => a.engineSlug === app.engineSlug)
        const contents = rt.db.appContents
          .filter((c) => c.appId === schemaApp?.id && c.langCode === langCode)
          .map(({ id, name }) => ({ id, name }))
          .sort((a, b) => a.name.localeCompare(b.name))
        const content = contentId === undefined ? contents[0] : contents.find((c) => c.id === contentId)
        if (contents.length === 0) {
          throw new ApiError(`${app.title} has no gameplay data in the CMS for ${language.displayName}, so nothing from the library would show in it`, 409, { code: 'CONFLICT' })
        }
        if (!content) throw notFound(`${app.title} has no gameplay document ${contentId ?? ''} in ${language.displayName}`)
        const title = `${app.title} — ${language.displayName}`
        const query = new URLSearchParams({ title, orientation: engine.orientation })
        return { title, orientation: engine.orientation, entryUrl: `${rt.options.assetBase}mock-preview.html?${query.toString()}`, content, contents }
      }),
  }
}

export function mockSlugs(rt: MockRuntime): SlugsApi {
  return {
    engines: () =>
      rt.call('signed-in', () =>
        [...rt.db.engineSlugs].sort().map((slug) => {
          const engine = findEngine(rt.db, slug) ?? null
          return { slug, initialized: engine !== null, engine }
        }),
      ),
    cores: () =>
      rt.call('signed-in', () =>
        [...rt.db.cores]
          .sort((a, b) => `${a.engineSlug}/${a.slug}`.localeCompare(`${b.engineSlug}/${b.slug}`))
          .map(({ engineSlug, slug }) => ({ engineSlug, slug })),
      ),
    reserveEngine: (slug) =>
      rt.call('signed-in', () => {
        if (!SLUG_PATTERN.test(slug)) throw badRequest('Slug must be lowercase letters, digits and dashes')
        if (rt.db.engineSlugs.includes(slug)) throw new ApiError(`Engine slug "${slug}" is already reserved`, 409)
        rt.db.engineSlugs.push(slug)
      }),
    reserveCore: (engineSlug, slug) =>
      rt.call('signed-in', () => {
        const engine = findEngine(rt.db, engineSlug)
        if (!engine) throw badRequest(`Engine "${engineSlug}" is not initialized`)
        if (!engine.hasCoreLevel) throw badRequest(`Engine "${engineSlug}" has no core level`)
        if (!SLUG_PATTERN.test(slug)) throw badRequest('Slug must be lowercase letters, digits and dashes')
        if (findCore(rt.db, engineSlug, slug)) {
          throw new ApiError(`Core slug "${engineSlug}/${slug}" is already reserved`, 409)
        }
        rt.db.cores.push({ engineSlug, slug, title: null })
      }),
  }
}

function addItem(
  rt: MockRuntime,
  ref: { kind: ItemKind; engineSlug: string; bookSlug: string | null; langCode: string | null },
  file: File,
  versionNotes: string,
  hasIcon: boolean,
): InventoryItem {
  // Git Issue 148: uploading changes no manifest (the API's spec 121, FR-010), so the language manifests are made
  // before the new version exists, as the API's start-up step has made them; one made later would pin it.
  ensureLanguageManifests(rt.db, rt.nowIso())
  const previous = lineage(rt.db, ref)[0]
  const record: ItemRecord = {
    id: newId(rt.db, 'item'),
    ...ref,
    version: (previous?.version ?? 0) + 1,
    status: 'development',
    size: file.size,
    hasIcon: hasIcon || (previous?.hasIcon ?? false),
    versionNotes: versionNotes.trim(),
    createdAt: rt.nowIso(),
    uploadedBy: rt.actor(),
    ...(rt.user ? { uploadedRole: rt.user.role } : {}),
    // A stand-in with a checksum's shape: the mock never reads the ZIP.
    sha256: fingerprint(`${file.name}:${String(file.size)}`),
  }
  rt.db.items.push(record)
  return toInventoryItem(rt.db, record)
}

function requireInitializedEngine(db: MockDb, slug: string) {
  const engine = findEngine(db, slug)
  if (!engine) throw badRequest(`Engine "${slug}" is not initialized — upload the engine first`)
  return engine
}

/** CLT-129: the mock doesn't open ZIPs, so an engine or book upload never carries a requirements file. */
const NO_REQUIREMENTS_FILE: RequirementsUploadNotice = { outcome: 'none' }
/** Git Issue 119: nor a schema file; only engine uploads answer one (book uploads `null`, as the API). */
const NO_SCHEMA_FILE: SchemaUploadNotice = { outcome: 'none' }

// Git Issue 83: only editors and admins upload, as the API answers (403 for a contributor).
export function mockUploads(rt: MockRuntime): UploadsApi {
  return {
    uploadEngine: (upload) =>
      rt.call('editor', () => {
        if (!rt.db.engineSlugs.includes(upload.engineSlug)) {
          throw badRequest(`Engine slug "${upload.engineSlug}" is not reserved`)
        }
        const index = rt.db.engines.findIndex((e) => e.slug === upload.engineSlug)
        const existing = rt.db.engines[index]
        const meta = upload.meta
        if (!existing) {
          if (!meta?.title.trim() || !meta.urlTemplate.trim()) {
            throw badRequest('Title and URL template are required on the first upload')
          }
          // The API's default (spec 023): a new engine can be played offline; a re-upload keeps the value.
          rt.db.engines.push({ slug: upload.engineSlug, ...meta, title: meta.title.trim(), cacheable: true })
        } else if (meta) {
          rt.db.engines[index] = { ...existing, ...meta, title: meta.title.trim() || existing.title }
        }
        const kind: ItemKind = 'engine'
        const item = addItem(rt, { kind, engineSlug: upload.engineSlug, bookSlug: null, langCode: null }, upload.file, upload.versionNotes, false)
        return { item, requirements: NO_REQUIREMENTS_FILE, schema: NO_SCHEMA_FILE }
      }),
    uploadCore: (upload) =>
      rt.call('editor', () => {
        const engine = requireInitializedEngine(rt.db, upload.engineSlug)
        if (!engine.hasCoreLevel) throw badRequest(`Engine "${engine.slug}" has no core level`)
        const core = findCore(rt.db, upload.engineSlug, upload.bookSlug)
        if (!core) throw badRequest(`Core slug "${upload.engineSlug}/${upload.bookSlug}" is not reserved`)
        const title = upload.bookTitle.trim()
        if (title) core.title = title
        const item = addItem(rt, { kind: 'core', engineSlug: engine.slug, bookSlug: core.slug, langCode: null }, upload.file, upload.versionNotes, false)
        return { item, requirements: NO_REQUIREMENTS_FILE, schema: null }
      }),
    uploadLanguagePack: (upload) =>
      rt.call('editor', () => {
        const engine = requireInitializedEngine(rt.db, upload.engineSlug)
        if (!findLanguage(rt.db, upload.langCode)) {
          throw badRequest(`Unknown language "${upload.langCode}" — add it in the Languages tab first`)
        }
        const bookSlug = upload.bookSlug?.trim() || null
        if (engine.hasCoreLevel && !bookSlug) throw badRequest(`Engine "${engine.slug}" requires a core slug`)
        if (!engine.hasCoreLevel && bookSlug) throw badRequest(`Engine "${engine.slug}" has no core level`)
        if (bookSlug && !findCore(rt.db, engine.slug, bookSlug)) {
          throw badRequest(`Core slug "${engine.slug}/${bookSlug}" is not reserved`)
        }
        const item = addItem(
          rt,
          { kind: 'lang', engineSlug: engine.slug, bookSlug, langCode: upload.langCode },
          upload.file,
          upload.versionNotes,
          true, // every language pack carries its icon (spec 019)
        )
        return item
      }),
  }
}
