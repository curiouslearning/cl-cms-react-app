import type { Definition, DefinitionNode, Field, OutdatedReference, ReferenceKind, ValidationIssue } from '../../types'
import type { GraphemeRecord, MockDb, SentenceRecord, SoundRecord, SyllableRecord, WordRecord } from '../db'
import { canonical } from './canonical'
import { child, segments } from './pointer'

/**
 * References in content documents (contract §2.8, §6, §9): collecting them by walking the definition and the document
 * together, the public projections of graphemes, words, sounds, syllables and sentences, the fingerprints that detect changes, the resolved
 * document stored on save, and the reasons a content's references are outdated.
 */

/** A reference found in an authoring document: where it is (a JSON Pointer with real keys and indexes) and its target. */
export interface CollectedReference {
  readonly path: string
  readonly type: ReferenceKind
  readonly id: string
}

/** A reference as a content stores it: with the fingerprint of the projection it was resolved with. */
export interface StoredReference extends CollectedReference {
  readonly fingerprint: string
}

/** Builds an absolute public URL from a path under the API origin (`/api/public/...`), at save time (§6.4). */
export type PublicUrl = (path: string) => string

export interface PublicPhoneme {
  readonly label: string
  readonly ipa: string | null
}

/** A sound inside a grapheme's `sounds` or a word's `segments` (`cms-grapheme-sound`). */
export interface PublicGraphemeSound {
  readonly id: string
  readonly phoneme: PublicPhoneme
  readonly audioUrl: string | null
}

export interface PublicGrapheme {
  readonly type: 'grapheme'
  readonly id: string
  readonly text: string
  readonly imageUrl: string | null
  readonly sounds: readonly PublicGraphemeSound[]
}

export interface PublicWord {
  readonly type: 'word'
  readonly id: string
  readonly text: string
  readonly audioUrl: string | null
  readonly segments: readonly { readonly grapheme: { readonly id: string; readonly text: string }; readonly sound: PublicGraphemeSound }[]
}

export interface PublicSound {
  readonly type: 'sound'
  readonly id: string
  readonly phoneme: PublicPhoneme
  readonly audioUrl: string | null
  readonly grapheme: { readonly id: string; readonly text: string }
}

/** A syllable or a sentence (`cms-syllable`, `cms-sentence`; Git Issue 114): its text and recording. */
export interface PublicPhrase {
  readonly type: 'syllable' | 'sentence'
  readonly id: string
  readonly text: string
  readonly audioUrl: string | null
}

export type Projection = PublicGrapheme | PublicWord | PublicSound | PublicPhrase

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isKind = (value: unknown, kinds: readonly ReferenceKind[]): value is ReferenceKind => kinds.some((k) => k === value)

// ---------------------------------------------------------------------------------------------------------------------
// Collecting

/**
 * The references of `data`, walking it with `definition` (§2.8): object fields in field order, map keys in document
 * order (named fields use their own node, other keys `values`), array items in order, `ref`s followed where used. Only
 * `reference` nodes produce references (raw fragments cannot contain them); a value that is not `{ type, id }` with a
 * kind the node allows is left to schema validation. Paths are JSON Pointers into `data`
 * (`/Levels/0/Puzzles/2/targetstones/0/StoneText`).
 */
export function collectReferences(definition: Definition, data: unknown): CollectedReference[] {
  const found: CollectedReference[] = []
  const walk = (node: DefinitionNode, value: unknown, path: string, stack: readonly string[]): void => {
    switch (node.type) {
      case 'reference':
        if (isRecord(value) && isKind(value['type'], node.to) && typeof value['id'] === 'string') {
          found.push({ path, type: value['type'], id: value['id'] })
        }
        return
      case 'ref': {
        const target = definition.definitions[node.definition]
        if (target === undefined || stack.includes(node.definition)) return
        walk(target, value, path, [...stack, node.definition])
        return
      }
      case 'object':
        if (!isRecord(value)) return
        for (const field of node.fields) {
          if (Object.hasOwn(value, field.key)) walk(field.node, value[field.key], child(path, field.key), stack)
        }
        return
      case 'map': {
        if (!isRecord(value)) return
        const named = new Map<string, Field>((node.fields ?? []).map((f) => [f.key, f]))
        for (const [key, item] of Object.entries(value)) walk(named.get(key)?.node ?? node.values, item, child(path, key), stack)
        return
      }
      case 'array':
        if (!Array.isArray(value)) return
        value.forEach((item: unknown, i) => walk(node.items, item, child(path, i), stack))
        return
      case 'string':
      case 'integer':
      case 'number':
      case 'boolean':
      case 'enum':
      case 'union':
      case 'raw':
        return
      default: {
        const unknown: never = node
        return unknown
      }
    }
  }
  walk(definition.root, data, '', [])
  return found
}

// ---------------------------------------------------------------------------------------------------------------------
// Projections (§6.1–§6.3)

const graphemeImagePath = (g: GraphemeRecord) => `/api/public/graphemes/${encodeURIComponent(g.id)}/image`
const soundAudioPath = (s: SoundRecord) =>
  `/api/public/graphemes/${encodeURIComponent(s.graphemeId)}/sounds/${encodeURIComponent(s.id)}/audio`
const wordAudioPath = (w: WordRecord) => `/api/public/words/${encodeURIComponent(w.id)}/audio`

const phraseAudioPath = (type: PublicPhrase['type'], id: string) => `/api/public/${type === 'syllable' ? 'syllables' : 'sentences'}/${encodeURIComponent(id)}/audio`

function phonemeOf(db: MockDb, sound: SoundRecord): PublicPhoneme {
  const phoneme = db.phonemes.find((p) => p.id === sound.phonemeId)
  return { label: phoneme?.label ?? '?', ipa: phoneme?.ipa ?? null }
}

function graphemeSound(db: MockDb, sound: SoundRecord, url: PublicUrl): PublicGraphemeSound {
  return { id: sound.id, phoneme: phonemeOf(db, sound), audioUrl: sound.audio ? url(soundAudioPath(sound)) : null }
}

export function projectGrapheme(db: MockDb, grapheme: GraphemeRecord, url: PublicUrl): PublicGrapheme {
  const sounds = db.sounds.filter((s) => s.graphemeId === grapheme.id).sort((a, b) => a.sortOrder - b.sortOrder)
  return {
    type: 'grapheme',
    id: grapheme.id,
    text: grapheme.text,
    imageUrl: grapheme.image ? url(graphemeImagePath(grapheme)) : null,
    sounds: sounds.map((s) => graphemeSound(db, s, url)),
  }
}

export function projectWord(db: MockDb, word: WordRecord, url: PublicUrl): PublicWord {
  const segments: PublicWord['segments'][number][] = []
  for (const soundId of word.segments) {
    const sound = db.sounds.find((s) => s.id === soundId)
    const grapheme = sound && db.graphemes.find((g) => g.id === sound.graphemeId)
    if (sound && grapheme) segments.push({ grapheme: { id: grapheme.id, text: grapheme.text }, sound: graphemeSound(db, sound, url) })
  }
  return { type: 'word', id: word.id, text: word.text, audioUrl: word.audio ? url(wordAudioPath(word)) : null, segments }
}

export function projectSound(db: MockDb, sound: SoundRecord, grapheme: GraphemeRecord, url: PublicUrl): PublicSound {
  const { id, phoneme, audioUrl } = graphemeSound(db, sound, url)
  return { type: 'sound', id, phoneme, audioUrl, grapheme: { id: grapheme.id, text: grapheme.text } }
}

export function projectPhrase(type: PublicPhrase['type'], record: SyllableRecord | SentenceRecord, url: PublicUrl): PublicPhrase {
  return { type, id: record.id, text: record.text, audioUrl: record.audio ? url(phraseAudioPath(type, record.id)) : null }
}

/** What a reference points at now: its projection, or why it cannot be resolved for a content in `langCode`. */
export type Lookup =
  | { readonly status: 'ok'; readonly projection: Projection }
  | { readonly status: 'missing' }
  | { readonly status: 'wrong-language' }

/** Finds a reference's target for a content in `langCode` (§6.5; a sound's language is its grapheme's). */
export function lookupReference(db: MockDb, ref: Pick<CollectedReference, 'type' | 'id'>, langCode: string, url: PublicUrl): Lookup {
  const ok = (language: string, projection: () => Projection): Lookup =>
    language === langCode ? { status: 'ok', projection: projection() } : { status: 'wrong-language' }
  switch (ref.type) {
    case 'grapheme': {
      const grapheme = db.graphemes.find((g) => g.id === ref.id)
      return grapheme ? ok(grapheme.languageCode, () => projectGrapheme(db, grapheme, url)) : { status: 'missing' }
    }
    case 'word': {
      const word = db.words.find((w) => w.id === ref.id)
      return word ? ok(word.languageCode, () => projectWord(db, word, url)) : { status: 'missing' }
    }
    case 'sound': {
      const sound = db.sounds.find((s) => s.id === ref.id)
      const grapheme = sound && db.graphemes.find((g) => g.id === sound.graphemeId)
      return sound && grapheme ? ok(grapheme.languageCode, () => projectSound(db, sound, grapheme, url)) : { status: 'missing' }
    }
    case 'syllable': {
      const syllable = db.syllables.find((s) => s.id === ref.id)
      return syllable ? ok(syllable.languageCode, () => projectPhrase('syllable', syllable, url)) : { status: 'missing' }
    }
    case 'sentence': {
      const sentence = db.sentences.find((s) => s.id === ref.id)
      return sentence ? ok(sentence.languageCode, () => projectPhrase('sentence', sentence, url)) : { status: 'missing' }
    }
    default: {
      const unknown: never = ref.type
      return unknown
    }
  }
}

/** Origin-relative URLs: what fingerprints are computed with, so a public base change flags nothing (§9). */
const relative: PublicUrl = (path) => path

/**
 * The fingerprint of a reference's current projection: its canonical JSON with origin-relative URLs (data-model; the
 * API hashes the same text). Equal fingerprints mean the published object would be the same.
 */
export function fingerprint(db: MockDb, ref: Pick<CollectedReference, 'type' | 'id'>, langCode: string): string | null {
  const found = lookupReference(db, ref, langCode, relative)
  return found.status === 'ok' ? canonical(found.projection) : null
}

// ---------------------------------------------------------------------------------------------------------------------
// Resolving (§6.5)

export type Resolution =
  | {
      readonly ok: true
      /** The authoring document with each reference replaced by its projection; `null` when it has no references. */
      readonly resolved: unknown
      readonly references: readonly StoredReference[]
    }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] }

/** Replaces the value at `path` (a JSON Pointer from `collectReferences`, so it exists) in the deep copy `doc`. */
function replaceAt(doc: unknown, path: string, value: unknown): unknown {
  const keys = segments(path)
  const last = keys.pop()
  if (last === undefined) return value
  let parent: unknown = doc
  for (const key of keys) parent = typeof parent === 'object' && parent !== null ? Reflect.get(parent, key) : undefined
  if (typeof parent === 'object' && parent !== null) Reflect.set(parent, last, value)
  return doc
}

/**
 * Checks every reference of `data` (it exists: `REFERENCE_NOT_FOUND`; it belongs to `langCode`:
 * `REFERENCE_WRONG_LANGUAGE`) and builds the resolved document with absolute URLs from `url`, plus the reference list
 * with fingerprints. `data` itself is not changed. Run after schema validation.
 */
export function resolveDocument(db: MockDb, definition: Definition, data: unknown, langCode: string, url: PublicUrl): Resolution {
  const collected = collectReferences(definition, data)
  const issues: ValidationIssue[] = []
  const references: StoredReference[] = []
  let resolved: unknown = collected.length ? structuredClone(data) : null
  for (const ref of collected) {
    const found = lookupReference(db, ref, langCode, url)
    switch (found.status) {
      case 'missing':
        issues.push({ path: ref.path, code: 'REFERENCE_NOT_FOUND', message: `The ${ref.type} ${ref.id} does not exist.` })
        break
      case 'wrong-language':
        issues.push({ path: ref.path, code: 'REFERENCE_WRONG_LANGUAGE', message: `The ${ref.type} ${ref.id} is not in the content's language (${langCode}).` })
        break
      case 'ok':
        resolved = replaceAt(resolved, ref.path, found.projection)
        references.push({ ...ref, fingerprint: fingerprint(db, ref, langCode) ?? '' })
        break
      default: {
        const unknown: never = found
        return unknown
      }
    }
  }
  return issues.length ? { ok: false, issues } : { ok: true, resolved, references }
}

/**
 * The references an **adopted** version records (contract v5.1 §8.3.4): all of them, also when they cannot be
 * resolved, each with the fingerprint of its projection, or `''` when its target is missing or of another language
 * (so it shows as outdated). `resolved` is the resolved document, or `null` when some reference can't be resolved.
 */
export function adoptedReferences(db: MockDb, definition: Definition, data: unknown, langCode: string, url: PublicUrl): { readonly resolved: unknown; readonly references: readonly StoredReference[] } {
  const resolution = resolveDocument(db, definition, data, langCode, url)
  if (resolution.ok) return resolution
  return { resolved: null, references: collectReferences(definition, data).map((ref) => ({ ...ref, fingerprint: fingerprint(db, ref, langCode) ?? '' })) }
}

// ---------------------------------------------------------------------------------------------------------------------
// Outdated references (§9)

/** What a content keeps about its references, for the outdated check. */
export interface ResolvedState {
  /** The definition of the version the content is pinned to; `null` for legacy contents (no references). */
  readonly definition: Definition | null
  readonly data: unknown
  readonly langCode: string
  readonly references: readonly StoredReference[]
  readonly resolvedAt: string | null
  readonly updatedAt: string
}

/**
 * The content's outdated references (§8.3, §9), in path order of the document. Each has one reason, in the order of
 * contract v5.1 §9: `missing` (target gone) or `wrong-language` (target moved to another language) first; else
 * `snapshot-stale` when the snapshot is older than the last edit (or there is none) while the document has references;
 * else `changed` (its projection's fingerprint differs; URL bases are ignored). An empty list means the references are
 * up to date.
 */
export function outdatedReferences(db: MockDb, state: ResolvedState): OutdatedReference[] {
  const collected = state.definition === null ? [] : collectReferences(state.definition, state.data)
  if (collected.length && state.resolvedAt !== state.updatedAt) {
    return collected.map((ref) => {
      const found = lookupReference(db, ref, state.langCode, relative)
      return { ...ref, reason: found.status === 'ok' ? 'snapshot-stale' : found.status }
    })
  }
  const outdated: OutdatedReference[] = []
  for (const ref of state.references) {
    const { path, type, id } = ref
    const found = lookupReference(db, ref, state.langCode, relative)
    if (found.status !== 'ok') outdated.push({ path, type, id, reason: found.status })
    else if (canonical(found.projection) !== ref.fingerprint) outdated.push({ path, type, id, reason: 'changed' })
  }
  return outdated
}
