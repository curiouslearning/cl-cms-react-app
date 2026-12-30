import type { LibraryApi, LibraryQuery } from '../CmsApi'
import {
  ASSET_TYPES,
  type AssetProvenance,
  type AssetType,
  type AssetUsedBy,
  type CreatedSnapshot,
  type LanguageAsset,
  type LibraryAssetDetail,
  type LibraryAssetSummary,
  type LibrarySnapshotDetail,
  type LibrarySummary,
  type MediaDraft,
  type ReviewInput,
  type SnapshotItem,
  type SnapshotItemType,
  type SoundView,
  type Usage,
} from '../types'
import { assetKey } from './assetKeys'
import { audioVersionsOf, recordAudio } from './audioVersions'
import type { MediaDraftRecord, MockDb, MockProvenance, SoundRecord, StoredFile } from './db'
import { findLanguage } from './db'
import { graphemeTargets, soundsOf } from './lexicon'
import { ApiError } from '../errors'
import { badRequest, notFound, type MockRuntime } from './runtime'
import { addReview, itemReview, reviewsOf } from './reviews'
import { usagesOf, type Target } from './usages'

/**
 * The language library over the mock's own data (spec 016, contract §1 to §3). The registry is derived on every read from
 * the graphemes, phonemes, words, syllables and sentences, which is what the real API's transactional bookkeeping
 * amounts to: the next read always reflects the last write. Keys never change once given (`assetKeys.ts`).
 */

const DEFAULT_LIMIT = 50
export const MAX_LIMIT = 200
const MAX_QUERY = 100

interface Entry {
  readonly summary: LibraryAssetSummary
  /** What the asset's usages are looked up by. */
  readonly targets: readonly Target[]
  /** The audio a snapshot fingerprints: the files' data. */
  readonly audio: readonly (StoredFile | null)[]
}

const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0')

/**
 * A 64-character hex fingerprint of `text` (eight FNV-1a rounds with different offsets). The real API stores SHA-256;
 * the mock only needs "equal text, equal digest" and a stable shape.
 */
export function fingerprint(text: string): string {
  let out = ''
  for (let round = 0; round < 8; round += 1) {
    let h = (0x811c9dc5 ^ (round * 0x9e3779b1)) >>> 0
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 0x01000193) >>> 0
    }
    out += hex(h)
  }
  return out
}

function appsOf(usages: readonly Usage[]): { appId: string; appName: string }[] {
  const apps = new Map<string, string>()
  for (const u of usages) apps.set(u.appId, u.appName)
  return [...apps].map(([appId, appName]) => ({ appId, appName })).sort((a, b) => a.appName.localeCompare(b.appName))
}

function soundView(db: MockDb, sound: SoundRecord): SoundView {
  const phoneme = db.phonemes.find((p) => p.id === sound.phonemeId)
  const grapheme = db.graphemes.find((g) => g.id === sound.graphemeId)
  return {
    id: sound.id,
    graphemeId: sound.graphemeId,
    graphemeText: grapheme?.text ?? '?',
    phoneme: { id: sound.phonemeId, label: phoneme?.label ?? '?', ipa: phoneme?.ipa ?? null },
    hasAudio: sound.audio !== null,
    audioUrl: sound.audio?.dataUrl ?? null,
    sortOrder: sound.sortOrder,
  }
}

/**
 * Git Issue 40: what a learner sees or hears described in an item, the fields of the API's review marker for each type: not
 * its tags or notes, nor any recording, which has a state of its own.
 */
export function contentOf(db: MockDb, id: string): string {
  const of = (...fields: readonly unknown[]) => JSON.stringify(fields)
  const spoken = ({ phoneme }: SoundView) => phoneme.ipa ?? phoneme.label
  const g = db.graphemes.find((x) => x.id === id)
  if (g) return of(g.text, g.image, soundsOf(db, id).map((s) => [s.phonemeId, spoken(soundView(db, s))]))
  const p = db.phonemes.find((x) => x.id === id)
  if (p) return of(p.label, p.ipa)
  const w = db.words.find((x) => x.id === id)
  if (w) {
    const segments = w.segments.flatMap((soundId) => db.sounds.filter((s) => s.id === soundId)).map((s) => soundView(db, s))
    return of(w.text, w.gloss, segments.map((s) => [s.id, s.graphemeText, spoken(s)]))
  }
  const s = db.sentences.find((x) => x.id === id)
  if (s) return of(s.text, s.gloss)
  return of(db.syllables.find((x) => x.id === id)?.text)
}

/** A review that names another content than the item's now is a 409, as on the API. */
function refuseChanged(content: string, { contentMarker }: ReviewInput) {
  if (contentMarker === undefined || contentMarker === fingerprint(content)) return
  throw new ApiError('The content of this asset changed since it was read. Read it again before reviewing it', 409, { code: 'REVIEW_CONTENT_CHANGED' })
}

/** Every live asset of a language, as the registry lists it. */
export function entries(db: MockDb, language: string, only?: AssetType): Entry[] {
  const out: Entry[] = []
  const want = (type: AssetType) => only === undefined || only === type
  const summaryOf = (base: Omit<LibraryAssetSummary, 'usedByApps' | 'pendingMediaDrafts' | 'review'>, targets: readonly Target[]) => ({
    ...base,
    usedByApps: appsOf(usagesOf(db, targets)),
    // Git Issue 83: as the API, counted from the drafts kept apart.
    pendingMediaDrafts: db.mediaDrafts.filter((d) => d.assetId === base.id && d.status === 'pending').length,
    review: itemReview(db, base.id, contentOf(db, base.id)),
  })

  if (want('grapheme')) {
    for (const g of db.graphemes.filter((x) => x.languageCode === language)) {
      const sounds = soundsOf(db, g.id)
      const withAudio = sounds.filter((s) => s.audio !== null).length
      const targets = graphemeTargets(db, g.id)
      out.push({
        summary: summaryOf(
          {
            id: g.id,
            key: assetKey(db, 'grapheme', g.id, language, g.text),
            type: 'grapheme',
            languageCode: language,
            text: g.text,
            gloss: null,
            pronunciation: null,
            tags: [],
            audioState: sounds.length > 0 && withAudio === sounds.length ? 'linked' : 'missing',
            audioUrl: null,
            soundsWithAudio: withAudio,
            soundsTotal: sounds.length,
            createdAt: g.createdAt,
            updatedAt: g.updatedAt,
          },
          targets,
        ),
        targets,
        audio: sounds.map((s) => s.audio),
      })
    }
  }
  if (want('phoneme')) {
    for (const p of db.phonemes.filter((x) => x.languageCode === language)) {
      const sounds = db.sounds.filter((s) => s.phonemeId === p.id)
      const targets = sounds.map((s): Target => ({ type: 'sound', id: s.id }))
      out.push({
        summary: summaryOf(
          {
            id: p.id,
            key: assetKey(db, 'phoneme', p.id, language, p.label),
            type: 'phoneme',
            languageCode: language,
            text: p.label,
            gloss: null,
            pronunciation: p.ipa,
            tags: [],
            audioState: sounds.some((s) => s.audio !== null) ? 'linked' : 'missing',
            audioUrl: null,
            soundsWithAudio: null,
            soundsTotal: null,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
          },
          targets,
        ),
        targets,
        audio: sounds.map((s) => s.audio),
      })
    }
  }
  if (want('syllable')) {
    for (const s of db.syllables.filter((x) => x.languageCode === language)) {
      out.push({
        summary: summaryOf(
          {
            id: s.id,
            key: assetKey(db, 'syllable', s.id, language, s.text),
            type: 'syllable',
            languageCode: language,
            text: s.text,
            gloss: null,
            pronunciation: null,
            tags: [],
            audioState: s.audio ? 'linked' : 'missing',
            audioUrl: s.audio?.dataUrl ?? null,
            soundsWithAudio: null,
            soundsTotal: null,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
          },
          [{ type: 'syllable', id: s.id }],
        ),
        targets: [{ type: 'syllable', id: s.id }],
        audio: [s.audio],
      })
    }
  }
  if (want('word')) {
    for (const w of db.words.filter((x) => x.languageCode === language)) {
      const ipa = w.segments.flatMap((soundId) => {
        const sound = db.sounds.find((s) => s.id === soundId)
        const phoneme = sound ? db.phonemes.find((p) => p.id === sound.phonemeId) : undefined
        return phoneme ? [phoneme.ipa ?? phoneme.label] : []
      })
      const targets: Target[] = [{ type: 'word', id: w.id }]
      out.push({
        summary: summaryOf(
          {
            id: w.id,
            key: assetKey(db, 'word', w.id, language, w.text),
            type: 'word',
            languageCode: language,
            text: w.text,
            gloss: w.gloss,
            pronunciation: ipa.length > 0 ? ipa.join(' ') : null,
            tags: [...w.tags],
            audioState: w.audio ? 'linked' : 'missing',
            audioUrl: w.audio?.dataUrl ?? null,
            soundsWithAudio: null,
            soundsTotal: null,
            createdAt: w.createdAt,
            updatedAt: w.updatedAt,
          },
          targets,
        ),
        targets,
        audio: [w.audio],
      })
    }
  }
  if (want('sentence')) {
    for (const s of db.sentences.filter((x) => x.languageCode === language)) {
      out.push({
        summary: summaryOf(
          {
            id: s.id,
            key: assetKey(db, 'sentence', s.id, language, s.text),
            type: 'sentence',
            languageCode: language,
            text: s.text,
            gloss: s.gloss,
            pronunciation: null,
            tags: [],
            audioState: s.audio ? 'linked' : 'missing',
            audioUrl: s.audio?.dataUrl ?? null,
            soundsWithAudio: null,
            soundsTotal: null,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
          },
          [{ type: 'sentence', id: s.id }],
        ),
        targets: [{ type: 'sentence', id: s.id }],
        audio: [s.audio],
      })
    }
  }
  return out
}

function findEntry(db: MockDb, id: string): Entry {
  const language =
    db.graphemes.find((x) => x.id === id)?.languageCode ??
    db.phonemes.find((x) => x.id === id)?.languageCode ??
    db.words.find((x) => x.id === id)?.languageCode ??
    db.syllables.find((x) => x.id === id)?.languageCode ??
    db.sentences.find((x) => x.id === id)?.languageCode
  const entry = language === undefined ? undefined : entries(db, language).find((e) => e.summary.id === id)
  if (!entry) throw notFound('Asset not found')
  return entry
}

/** Usages grouped as the detail shows them: per app, per content, the live versions' references merged. */
function usedByOf(usages: readonly Usage[]): AssetUsedBy[] {
  type Content = AssetUsedBy['contents'][number]
  const apps = new Map<string, { appName: string; contents: Map<string, Content> }>()
  for (const u of usages) {
    const app = apps.get(u.appId) ?? { appName: u.appName, contents: new Map() }
    apps.set(u.appId, app)
    const before = app.contents.get(u.contentId)
    const known: Content['references'] = before?.references ?? []
    const seen = new Set(known.map((r) => `${r.path}\u0000${r.id}`))
    const extra = u.references.filter((r) => !seen.has(`${r.path}\u0000${r.id}`))
    app.contents.set(u.contentId, {
      contentId: u.contentId,
      contentName: u.contentName,
      langCode: u.langCode,
      active: (before?.active ?? false) || u.active,
      references: [...known, ...extra.map((r) => ({ path: r.path, type: r.type, id: r.id }))],
    })
  }
  return [...apps]
    .map(([appId, app]) => ({
      appId,
      appName: app.appName,
      contents: [...app.contents.values()].sort((a, b) => a.contentName.localeCompare(b.contentName)),
    }))
    .sort((a, b) => a.appName.localeCompare(b.appName))
}

/** Git Issue 83: a media draft as the API answers it; the mock's file address is its `data:` URL. */
function toMediaDraft(record: MediaDraftRecord): MediaDraft {
  const { file, ...rest } = record
  return { ...rest, contentType: file.type, fileUrl: file.dataUrl }
}

function detailOf(db: MockDb, entry: Entry): LibraryAssetDetail {
  const { summary } = entry
  const mediaDrafts = db.mediaDrafts
    .filter((d) => d.assetId === summary.id && d.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toMediaDraft)
  const base = { ...summary, contentMarker: fingerprint(contentOf(db, summary.id)), usedBy: usedByOf(usagesOf(db, entry.targets)), mediaDrafts }
  switch (summary.type) {
    case 'grapheme': {
      const record = db.graphemes.find((g) => g.id === summary.id)
      return {
        ...base,
        detail: {
          type: 'grapheme',
          notes: record?.notes ?? '',
          hasImage: record?.image != null,
          sounds: soundsOf(db, summary.id).map((s) => soundView(db, s)),
        },
      }
    }
    case 'phoneme': {
      const record = db.phonemes.find((p) => p.id === summary.id)
      return {
        ...base,
        detail: {
          type: 'phoneme',
          ipa: record?.ipa ?? null,
          sounds: db.sounds.filter((s) => s.phonemeId === summary.id).map((s) => soundView(db, s)),
        },
      }
    }
    case 'word': {
      const record = db.words.find((w) => w.id === summary.id)
      return {
        ...base,
        detail: {
          type: 'word',
          segments: (record?.segments ?? []).flatMap((soundId, position) => {
            const sound = db.sounds.find((s) => s.id === soundId)
            return sound ? [{ position, sound: soundView(db, sound) }] : []
          }),
        },
      }
    }
    case 'syllable':
      return { ...base, detail: { type: 'syllable' } }
    case 'sentence':
      return { ...base, detail: { type: 'sentence' } }
    default: {
      const exhaustive: never = summary.type
      return exhaustive
    }
  }
}

/** Git Issue 83: a pending draft, or 404 (unknown) and 409 (reviewed already), as the API answers. */
function pendingMediaDraft(db: MockDb, id: string): MediaDraftRecord {
  const draft = db.mediaDrafts.find((d) => d.id === id)
  if (!draft) throw notFound('Media draft not found')
  if (draft.status !== 'pending') throw new ApiError(`Media draft ${id} is not pending: only a pending draft can be accepted or discarded`, 409, { code: 'CONFLICT' })
  return draft
}

/** Git Issue 83: points the asset (or its sound) at the draft's file; 404 when the asset is gone. */
function serveDraft(rt: MockRuntime, draft: MediaDraftRecord): void {
  const { db } = rt
  const now = rt.nowIso()
  const target =
    draft.field === 'image'
      ? db.graphemes.find((g) => g.id === draft.assetId)
      : draft.soundId !== null
        ? db.sounds.find((s) => s.id === draft.soundId && s.graphemeId === draft.assetId)
        : (db.words.find((w) => w.id === draft.assetId) ?? db.syllables.find((x) => x.id === draft.assetId) ?? db.sentences.find((x) => x.id === draft.assetId))
  if (!target) throw notFound('The asset of this media draft no longer exists')
  if ('image' in target) target.image = draft.file
  else {
    // Git Issue 39: the sender's recording, as they sent it.
    recordAudio(db, draft, target.audio, draft.file, { note: draft.note, uploadedAt: draft.createdAt, uploadedBy: draft.createdBy })
    target.audio = draft.file
  }
  target.updatedAt = now
}

function review(rt: MockRuntime, draft: MediaDraftRecord, status: 'accepted' | 'discarded'): MediaDraft {
  draft.status = status
  draft.reviewedBy = rt.actor() ?? 'unknown'
  draft.reviewedAt = rt.nowIso()
  return toMediaDraft(draft)
}

function requireCode(value: string | undefined, what: string): string {
  if (!value?.trim()) throw badRequest(`${what} is required`)
  return value
}

export function intIn(value: number | undefined, fallback: number, min: number, max: number, what: string): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value < min || value > max) throw badRequest(`${what} must be a whole number from ${String(min)} to ${String(max)}`)
  return value
}

function listAssets(rt: MockRuntime, query: LibraryQuery) {
  const { db } = rt
  const language = requireCode(query.language, 'language')
  if (!(ASSET_TYPES as readonly string[]).includes(query.type)) throw badRequest('type is required and must be an asset type')
  if (query.q !== undefined && query.q.length > MAX_QUERY) throw badRequest(`q must be at most ${String(MAX_QUERY)} characters`)
  if (query.audio !== undefined && query.audio !== 'missing' && query.audio !== 'linked') throw badRequest('audio must be missing or linked')
  if (query.mediaDrafts !== undefined && query.mediaDrafts !== 'pending' && query.mediaDrafts !== 'none') throw badRequest('mediaDrafts must be pending or none')
  if (query.sort !== undefined && query.sort !== 'text' && query.sort !== 'updatedAt') throw badRequest('sort must be text or updatedAt')
  const usedBy = query.usedBy
  if (usedBy !== undefined && usedBy !== 'any' && usedBy !== 'none' && !db.apps.some((a) => a.id === usedBy)) {
    throw badRequest(`usedBy: "${usedBy}" is not an app`)
  }
  const limit = intIn(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT, 'limit')
  const offset = intIn(query.offset, 0, 0, Number.MAX_SAFE_INTEGER, 'offset')
  const needle = query.q?.trim().toLowerCase()
  const matches = entries(db, language, query.type)
    .map((e) => e.summary)
    .filter((a) => (needle ? a.text.toLowerCase().includes(needle) : true))
    .filter((a) => (query.tag !== undefined && a.type === 'word' ? a.tags.includes(query.tag) : true))
    .filter((a) => (query.audio ? a.audioState === query.audio : true))
    .filter((a) => (query.mediaDrafts ? (query.mediaDrafts === 'pending') === a.pendingMediaDrafts > 0 : true))
    .filter((a) => (query.review === 'changed' ? a.review.changedSince : query.review ? a.review.state === query.review : true))
    .filter((a) => {
      if (usedBy === undefined || usedBy === 'any') return true
      if (usedBy === 'none') return a.usedByApps.length === 0
      return a.usedByApps.some((app) => app.appId === usedBy)
    })
  matches.sort(
    query.sort === 'updatedAt'
      ? (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)
      : (a, b) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id),
  )
  return { items: matches.slice(offset, offset + limit), total: matches.length, limit, offset }
}

const latestOf = (db: MockDb, language: string): LibrarySnapshotDetail | undefined => db.snapshots.filter((s) => s.languageCode === language).at(-1)

// The mock's snapshots hold the library's tabs' types only; the API's also hold UI text (Git Issue #43), last.
const TYPE_ORDER: Readonly<Record<SnapshotItemType, number>> = { grapheme: 0, phoneme: 1, syllable: 2, word: 3, sentence: 4, ui_text: 5 }

function snapshotItems(db: MockDb, language: string): SnapshotItem[] {
  return entries(db, language)
    .map((e): SnapshotItem => {
      const s = e.summary
      const content = JSON.stringify([s.type, s.key, s.text, s.gloss, s.pronunciation, s.tags, s.audioState])
      const files = e.audio.flatMap((f) => (f ? [f.dataUrl] : []))
      return {
        assetId: s.id,
        type: s.type,
        key: s.key,
        text: s.text,
        contentFingerprint: fingerprint(content),
        audioFingerprint: files.length > 0 ? fingerprint(files.join('\u0000')) : null,
      }
    })
    .sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.key.localeCompare(b.key))
}

/** The language's snapshot now: the latest one when nothing changed. */
function takeSnapshot(rt: MockRuntime, code: string): CreatedSnapshot {
  if (!findLanguage(rt.db, code)) throw badRequest(`Unknown language "${code}"`)
  const items = snapshotItems(rt.db, code)
  const digest = fingerprint(items.map((i) => `${i.assetId}:${i.contentFingerprint}:${i.audioFingerprint ?? ''}`).join('\n'))
  const latest = latestOf(rt.db, code)
  if (latest && latest.digest === digest) return { ...latest, unchanged: true }
  const createdAt = rt.nowIso()
  const day = createdAt.slice(0, 10)
  const n = rt.db.snapshots.filter((s) => s.languageCode === code && s.day === day).length + 1
  const counts: Record<AssetType, number> = { grapheme: 0, phoneme: 0, syllable: 0, word: 0, sentence: 0 }
  for (const item of items) if (item.type !== 'ui_text') counts[item.type] += 1
  const snapshot: LibrarySnapshotDetail = {
    id: `${code}-${day}.${String(n)}`,
    languageCode: code,
    day,
    n,
    digest,
    assetCount: items.length,
    counts,
    createdAt,
    createdBy: rt.actor() ?? 'unknown',
    items,
  }
  rt.db.snapshots.push(snapshot)
  return { ...snapshot, unchanged: false }
}

/** Git Issue 58: what a language's games are made from at a Publish. The mock counts every library item as used; the API only those the games use. */
export function provenanceOf(rt: MockRuntime, code: string): MockProvenance {
  const { id, items } = takeSnapshot(rt, code)
  const assets = items.map(({ assetId, key, audioFingerprint }): AssetProvenance => {
    const content = contentOf(rt.db, assetId)
    const { state, changedSince } = itemReview(rt.db, assetId, content)
    const recordings = audioVersionsOf(rt, assetId, content)
      .filter((v) => v.current)
      .map((v) => ({ soundId: v.soundId, version: v.version, state: v.review.state, changedSince: v.review.changedSince }))
    return { key, audioFingerprint, review: { state, changedSince }, recordings }
  })
  return { langCode: code, snapshotId: id, assets: assets.sort((a, b) => (a.key < b.key ? -1 : 1)) }
}

function withoutItems({ items: _items, ...snapshot }: LibrarySnapshotDetail) {
  return snapshot
}

/** Contributors do not see who took a snapshot (the API hides the email from them). */
function forReader<T extends { readonly createdBy: string | null }>(rt: MockRuntime, snapshot: T): T {
  return rt.user?.role === 'contributor' ? { ...snapshot, createdBy: null } : snapshot
}

/** Bytes of a stored file's `data:` URL (base64 or percent-encoded). */
function bytesOf(file: StoredFile | null): number {
  if (!file) return 0
  const comma = file.dataUrl.indexOf(',')
  const data = file.dataUrl.slice(comma + 1)
  if (!file.dataUrl.slice(0, comma).endsWith(';base64')) return new TextEncoder().encode(decodeURIComponent(data)).length
  return Math.floor((data.length * 3) / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0)
}

/** The library types a content document can point at, as the API's asset set reads them (a sound counts as its letter). */
const REFERENCED_TYPES: readonly AssetType[] = ['grapheme', 'syllable', 'word', 'sentence']

/**
 * CLT-130, as the API's `GET /api/languages/{code}/assets` reads the library: every item of the language that a live
 * content document points at (the library's `usedBy=any`), by key, with the bytes of its stored files (a letter: its
 * picture and all its sounds; 0 without a file). Sorted by key in code-unit order.
 */
export function referencedAssets(db: MockDb, language: string): LanguageAsset[] {
  return REFERENCED_TYPES.flatMap((type) => entries(db, language, type))
    .filter((e) => e.summary.usedByApps.length > 0)
    .map((e) => {
      const image = e.summary.type === 'grapheme' ? (db.graphemes.find((g) => g.id === e.summary.id)?.image ?? null) : null
      return { key: e.summary.key, type: e.summary.type, size: bytesOf(image) + e.audio.reduce((sum, f) => sum + bytesOf(f), 0) }
    })
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

/** A language's items and those missing audio, per type (the library summary's counts; Git Issue 111 reads them too). */
export function libraryCounts(db: MockDb, language: string): LibrarySummary['counts'] {
  const count = (type: AssetType) => {
    const list = entries(db, language, type)
    return { total: list.length, missingAudio: list.filter((e) => e.summary.audioState === 'missing').length }
  }
  return { grapheme: count('grapheme'), phoneme: count('phoneme'), syllable: count('syllable'), word: count('word'), sentence: count('sentence') }
}

/** All but the worklist, which also reads the games (`worklist.ts`). */
export function mockLibrary(rt: MockRuntime): Omit<LibraryApi, 'worklist'> {
  return {
    summary: (language) =>
      rt.call('signed-in', () => {
        const code = requireCode(language, 'language')
        const summary: LibrarySummary = { languageCode: code, counts: libraryCounts(rt.db, code), latestSnapshotId: latestOf(rt.db, code)?.id ?? null }
        return summary
      }),
    assets: (query) => rt.call('signed-in', () => listAssets(rt, query)),
    asset: (id) => rt.call('signed-in', () => detailOf(rt.db, findEntry(rt.db, id))),
    usages: (id) => rt.call('signed-in', () => usagesOf(rt.db, findEntry(rt.db, id).targets)),
    createSnapshot: (languageCode) => rt.call('editor', () => takeSnapshot(rt, requireCode(languageCode, 'languageCode'))),
    latestSnapshot: (language) =>
      rt.call('signed-in', () => {
        const latest = latestOf(rt.db, requireCode(language, 'language'))
        if (!latest) throw notFound('No snapshot yet')
        return forReader(rt, latest)
      }),
    snapshot: (id) =>
      rt.call('signed-in', () => {
        const found = rt.db.snapshots.find((s) => s.id === id)
        if (!found) throw notFound('Snapshot not found')
        return forReader(rt, found)
      }),
    snapshots: (language, page = {}) =>
      rt.call('signed-in', () => {
        const code = requireCode(language, 'language')
        const limit = intIn(page.limit, DEFAULT_LIMIT, 1, MAX_LIMIT, 'limit')
        const offset = intIn(page.offset, 0, 0, Number.MAX_SAFE_INTEGER, 'offset')
        const all = rt.db.snapshots.filter((s) => s.languageCode === code).reverse()
        return { items: all.slice(offset, offset + limit).map(withoutItems).map((s) => forReader(rt, s)), total: all.length, limit, offset }
      }),
    // Git Issue 83: the mock's callers are all signed-in sessions, so the API's bearer refusal has no counterpart here.
    acceptMediaDraft: (id) =>
      rt.call('editor', () => {
        const draft = pendingMediaDraft(rt.db, id)
        serveDraft(rt, draft)
        return review(rt, draft, 'accepted')
      }),
    discardMediaDraft: (id) => rt.call('editor', () => review(rt, pendingMediaDraft(rt.db, id), 'discarded')),
    audioVersions: (id) => rt.call('signed-in', () => audioVersionsOf(rt, id, contentOf(rt.db, id))),
    reviews: (id) => rt.call('signed-in', () => {
      const all = reviewsOf(rt, findEntry(rt.db, id).summary.id)
      return { items: all.slice(0, MAX_LIMIT), total: all.length, limit: MAX_LIMIT, offset: 0 }
    }),
    addReview: (id, input) =>
      rt.call('editor', () => {
        const content = contentOf(rt.db, findEntry(rt.db, id).summary.id)
        refuseChanged(content, input)
        return addReview(rt, { assetId: id, audioVersionId: null, content }, input)
      }),
    addRecordingReview: (versionId, input) =>
      rt.call('editor', () => {
        const version = rt.db.audioVersions.find((v) => v.id === versionId)
        if (!version) throw notFound('Recording not found')
        const assetId = findEntry(rt.db, version.assetId).summary.id
        const content = contentOf(rt.db, assetId)
        refuseChanged(content, input)
        return addReview(rt, { assetId, audioVersionId: versionId, content }, input)
      }),
  }
}
