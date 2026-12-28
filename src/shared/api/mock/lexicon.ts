import type { GraphemesApi, PhonemesApi, WordsApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { Grapheme, Phoneme, Sound, Word } from '../types'
import {
  findLanguage,
  newUuid,
  type GraphemeRecord,
  type MockDb,
  type PhonemeRecord,
  type SoundRecord,
  type StoredFile,
  type WordRecord,
} from './db'
import { keepServed, recordAudio, uploadedNow } from './audioVersions'
import { badRequest, notFound, publicApiUrl, type MockRuntime } from './runtime'
import { refuseIfReferenced, usagesOf, type Target } from './usages'

/**
 * Graphemes, phonemes and words in memory, with the rules of the cross-project contract v1
 * (specs/007-graphemes-words/contracts/graphemes-words-contract.md): 400 for a missing language, an unknown one in a
 * write, and a phoneme or sound of another language (a list for an unknown language is empty, as in the real API),
 * 404, 409 for duplicates and anything still in use, 413/415 for files.
 * Uploaded files are kept as `data:` URLs so the mock can show and play them.
 */

export const conflict = (message: string) => new ApiError(message, 409)

const MAX_BYTES = 5 * 1024 * 1024
type MediaKind = 'image' | 'audio'
const MEDIA_TYPES: Readonly<Record<MediaKind, readonly string[]>> = {
  image: ['image/png', 'image/jpeg', 'image/webp'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm'],
}
const MEDIA_NAMES: Readonly<Record<MediaKind, string>> = { image: 'PNG, JPEG or WebP', audio: 'MP3, WAV, OGG or WebM' }
/** How browsers also label WAV, WebM and MP3 audio; the contract accepts them and stores the canonical type. */
const AUDIO_ALIASES: Readonly<Record<string, string>> = {
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'video/webm': 'audio/webm',
  'audio/mp3': 'audio/mpeg',
}

/** The type the contract stores a file as: an audio alias becomes its canonical type. */
function storedType(type: string, kind: MediaKind): string {
  return kind === 'audio' ? (AUDIO_ALIASES[type] ?? type) : type
}

function mediaProblem(file: File, kind: MediaKind): ApiError | null {
  if (!MEDIA_TYPES[kind].includes(storedType(file.type, kind))) {
    return new ApiError(`Unsupported file type "${file.type || 'unknown'}": use ${MEDIA_NAMES[kind]}`, 415)
  }
  if (file.size > MAX_BYTES) return new ApiError('File too large: the limit is 5 MB', 413)
  return null
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsDataURL(file)
  })
}

/** Reads an acceptable file, then runs `apply` as an editor call; a refused file fails inside the call (after the role check). */
export async function withUpload<T>(rt: MockRuntime, file: File, kind: MediaKind, apply: (stored: StoredFile) => T): Promise<T> {
  const problem = mediaProblem(file, kind)
  let stored: StoredFile | null = null
  if (!problem) {
    const type = storedType(file.type, kind)
    // The data URL names the stored type too, so the mock serves what the server would.
    const dataUrl = (await readAsDataUrl(file)).replace(/^data:[^;,]*/, `data:${type}`)
    stored = { dataUrl, type }
  }
  return rt.call('editor', () => {
    if (!stored) throw problem ?? badRequest('File refused')
    return apply(stored)
  })
}

/** A list's `language`: required (400), but an unknown one just lists nothing, as the real API does (T035). */
export function listLanguage(code: string | undefined): string {
  if (!code) throw badRequest('language is required')
  return code
}

export function requireLanguage(db: MockDb, code: string | undefined): string {
  if (!code) throw badRequest('language is required')
  if (!findLanguage(db, code)) throw badRequest(`Unknown language "${code}"`)
  return code
}

export function requireText(value: string, what: string): string {
  const text = value.trim()
  if (!text) throw badRequest(`${what} is required`)
  return text
}

const plural = (n: number, noun: string) => `${String(n)} ${noun}${n === 1 ? '' : 's'}`

function findGrapheme(db: MockDb, id: string): GraphemeRecord {
  const record = db.graphemes.find((g) => g.id === id)
  if (!record) throw notFound('Grapheme not found')
  return record
}

function findPhoneme(db: MockDb, id: string): PhonemeRecord {
  const record = db.phonemes.find((p) => p.id === id)
  if (!record) throw notFound('Phoneme not found')
  return record
}

function findSound(db: MockDb, graphemeId: string, soundId: string): SoundRecord {
  const record = db.sounds.find((s) => s.id === soundId && s.graphemeId === graphemeId)
  if (!record) throw notFound('Sound not found')
  return record
}

function findWord(db: MockDb, id: string): WordRecord {
  const record = db.words.find((w) => w.id === id)
  if (!record) throw notFound('Word not found')
  return record
}

/** A grapheme and its sounds, as reference targets (contract v5 §8.5). */
export function graphemeTargets(db: MockDb, id: string): Target[] {
  return [{ type: 'grapheme', id }, ...soundsOf(db, id).map((s): Target => ({ type: 'sound', id: s.id }))]
}

/** Words whose segments use any of `soundIds`, sorted by text. */
function wordsUsing(db: MockDb, soundIds: readonly string[]): WordRecord[] {
  return db.words.filter((w) => w.segments.some((s) => soundIds.includes(s))).sort((a, b) => a.text.localeCompare(b.text))
}

function usedBy(words: readonly WordRecord[]): string {
  return `${plural(words.length, 'word')} (${words.map((w) => w.text).join(', ')})`
}

/** A recording's public link while there is one (contract v3 §5), on the configured API base. */
function publicAudio(rt: MockRuntime, audio: StoredFile | null, path: string): string | null {
  return audio ? publicApiUrl(rt.options.apiBaseUrl, path, window.location.origin) : null
}

function toSound(rt: MockRuntime, sound: SoundRecord): Sound {
  const phoneme = rt.db.phonemes.find((p) => p.id === sound.phonemeId)
  const path = `/api/public/graphemes/${encodeURIComponent(sound.graphemeId)}/sounds/${encodeURIComponent(sound.id)}/audio`
  return {
    id: sound.id,
    graphemeId: sound.graphemeId,
    phoneme: { id: sound.phonemeId, label: phoneme?.label ?? '?', ipa: phoneme?.ipa ?? null },
    hasAudio: sound.audio !== null,
    sortOrder: sound.sortOrder,
    publicAudioUrl: publicAudio(rt, sound.audio, path),
  }
}

export function soundsOf(db: MockDb, graphemeId: string): SoundRecord[] {
  return db.sounds
    .filter((s) => s.graphemeId === graphemeId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
}

function toGrapheme(rt: MockRuntime, g: GraphemeRecord): Grapheme {
  return {
    id: g.id,
    languageCode: g.languageCode,
    text: g.text,
    notes: g.notes,
    hasImage: g.image !== null,
    sounds: soundsOf(rt.db, g.id).map((s) => toSound(rt, s)),
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  }
}

function toPhoneme(p: PhonemeRecord): Phoneme {
  return { id: p.id, languageCode: p.languageCode, label: p.label, ipa: p.ipa }
}

function toWord(rt: MockRuntime, w: WordRecord): Word {
  const { db } = rt
  return {
    id: w.id,
    languageCode: w.languageCode,
    text: w.text,
    hasAudio: w.audio !== null,
    publicAudioUrl: publicAudio(rt, w.audio, `/api/public/words/${encodeURIComponent(w.id)}/audio`),
    gloss: w.gloss,
    tags: [...w.tags],
    segments: w.segments.flatMap((soundId, position) => {
      const sound = db.sounds.find((s) => s.id === soundId)
      if (!sound) return []
      const grapheme = db.graphemes.find((g) => g.id === sound.graphemeId)
      return [{ position, sound: { ...toSound(rt, sound), graphemeText: grapheme?.text ?? '?' } }]
    }),
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  }
}

const byText = (a: { readonly text: string }, b: { readonly text: string }) => a.text.localeCompare(b.text)

function ensureUniqueGrapheme(db: MockDb, languageCode: string, text: string, except?: string): void {
  if (db.graphemes.some((g) => g.languageCode === languageCode && g.text === text && g.id !== except)) {
    throw conflict(`Grapheme "${text}" already exists in this language`)
  }
}

function ensureUniquePhoneme(db: MockDb, languageCode: string, label: string, except?: string): void {
  if (db.phonemes.some((p) => p.languageCode === languageCode && p.label === label && p.id !== except)) {
    throw conflict(`Phoneme "${label}" already exists in this language`)
  }
}

function ensureUniqueWord(db: MockDb, languageCode: string, text: string, except?: string): void {
  if (db.words.some((w) => w.languageCode === languageCode && w.text === text && w.id !== except)) {
    throw conflict(`Word "${text}" already exists in this language`)
  }
}

/** A gloss as the contract stores it: trimmed, at most 500 characters, `""` (or `null`) stores none. */
export function checkGloss(gloss: string | null | undefined): string | null {
  const text = (gloss ?? '').trim()
  if (text.length > 500) throw badRequest('gloss: must be at most 500 characters')
  return text || null
}

/** Tags as the contract stores them: at most 20, each 1 to 40 characters once trimmed, no duplicates. */
function checkTags(tags: readonly string[]): string[] {
  if (tags.length > 20) throw badRequest('tags: at most 20 tags')
  const clean = tags.map((t) => t.trim())
  if (clean.some((t) => t.length < 1 || t.length > 40)) throw badRequest('tags: each tag must be 1 to 40 characters')
  if (new Set(clean).size !== clean.length) throw badRequest('tags: duplicate tags')
  return clean
}

/** Every sound must belong to a grapheme of `languageCode` (400 otherwise). */
function checkSegments(db: MockDb, languageCode: string, segments: readonly string[]): string[] {
  return segments.map((soundId) => {
    const sound = db.sounds.find((s) => s.id === soundId)
    const grapheme = sound ? db.graphemes.find((g) => g.id === sound.graphemeId) : undefined
    if (!grapheme || grapheme.languageCode !== languageCode) {
      throw badRequest(`Sound "${soundId}" is not a sound of language "${languageCode}"`)
    }
    return soundId
  })
}

/** What a language still has in this module, for the language delete guard (`catalog.ts`). */
export function lexiconUsage(db: MockDb, languageCode: string): string | null {
  const parts = [
    [db.graphemes.filter((g) => g.languageCode === languageCode).length, 'grapheme'],
    [db.phonemes.filter((p) => p.languageCode === languageCode).length, 'phoneme'],
    [db.words.filter((w) => w.languageCode === languageCode).length, 'word'],
    [db.syllables.filter((s) => s.languageCode === languageCode).length, 'syllable'],
    [db.sentences.filter((s) => s.languageCode === languageCode).length, 'sentence'],
    [db.uiTexts.filter((t) => t.languageCode === languageCode).length, 'UI text'],
  ] as const
  const present = parts.filter(([n]) => n > 0).map(([n, noun]) => plural(n, noun))
  return present.length ? present.join(', ') : null
}

export function mockGraphemes(rt: MockRuntime): GraphemesApi {
  const touch = (g: GraphemeRecord) => {
    g.updatedAt = rt.nowIso()
  }
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        return rt.db.graphemes
          .filter((g) => g.languageCode === code)
          .sort(byText)
          .map((g) => toGrapheme(rt, g))
      }),
    get: (id) => rt.call('signed-in', () => toGrapheme(rt, findGrapheme(rt.db, id))),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const text = requireText(input.text, 'Text')
        ensureUniqueGrapheme(rt.db, languageCode, text)
        const now = rt.nowIso()
        const record: GraphemeRecord = {
          id: newUuid(rt.db),
          languageCode,
          text,
          notes: (input.notes ?? '').trim(),
          image: null,
          createdAt: now,
          updatedAt: now,
        }
        rt.db.graphemes.push(record)
        return toGrapheme(rt, record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findGrapheme(rt.db, id)
        if (patch.text !== undefined) {
          const text = requireText(patch.text, 'Text')
          ensureUniqueGrapheme(rt.db, record.languageCode, text, id)
          record.text = text
        }
        if (patch.notes !== undefined) record.notes = patch.notes.trim()
        touch(record)
        return toGrapheme(rt, record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        const record = findGrapheme(rt.db, id)
        const soundIds = soundsOf(rt.db, id).map((s) => s.id)
        refuseIfReferenced(rt.db, graphemeTargets(rt.db, id), 'This grapheme')
        const users = wordsUsing(rt.db, soundIds)
        if (users.length) throw conflict(`Grapheme "${record.text}" is used by ${usedBy(users)} and cannot be deleted`)
        rt.db.sounds = rt.db.sounds.filter((s) => s.graphemeId !== id)
        rt.db.graphemes = rt.db.graphemes.filter((g) => g.id !== id)
      }),
    uploadImage: (id, file) =>
      withUpload(rt, file, 'image', (stored) => {
        const record = findGrapheme(rt.db, id)
        record.image = stored
        touch(record)
        return toGrapheme(rt, record)
      }),
    removeImage: (id) =>
      rt.call('editor', () => {
        const record = findGrapheme(rt.db, id)
        if (!record.image) throw notFound('This grapheme has no image')
        record.image = null
        touch(record)
      }),
    imageUrl: (id) => rt.db.graphemes.find((g) => g.id === id)?.image?.dataUrl ?? '',
    addSound: (id, phonemeId) =>
      rt.call('editor', () => {
        const grapheme = findGrapheme(rt.db, id)
        const phoneme = rt.db.phonemes.find((p) => p.id === phonemeId)
        if (!phoneme || phoneme.languageCode !== grapheme.languageCode) {
          throw badRequest('The phoneme must belong to the grapheme’s language')
        }
        const existing = soundsOf(rt.db, id)
        if (existing.some((s) => s.phonemeId === phonemeId)) {
          throw conflict(`Grapheme "${grapheme.text}" already has the sound "${phoneme.label}"`)
        }
        const now = rt.nowIso()
        const record: SoundRecord = {
          id: newUuid(rt.db),
          graphemeId: id,
          phonemeId,
          audio: null,
          sortOrder: existing.reduce((max, s) => Math.max(max, s.sortOrder + 1), 0),
          createdAt: now,
          updatedAt: now,
        }
        rt.db.sounds.push(record)
        touch(grapheme)
        return toSound(rt, record)
      }),
    updateSound: (id, soundId, patch) =>
      rt.call('editor', () => {
        const grapheme = findGrapheme(rt.db, id)
        const record = findSound(rt.db, id, soundId)
        if (patch.phonemeId !== undefined) {
          const phoneme = rt.db.phonemes.find((p) => p.id === patch.phonemeId)
          if (!phoneme || phoneme.languageCode !== grapheme.languageCode) {
            throw badRequest('The phoneme must belong to the grapheme’s language')
          }
          if (soundsOf(rt.db, id).some((s) => s.phonemeId === phoneme.id && s.id !== soundId)) {
            throw conflict(`Grapheme "${grapheme.text}" already has the sound "${phoneme.label}"`)
          }
          record.phonemeId = phoneme.id
        }
        if (patch.sortOrder !== undefined) record.sortOrder = patch.sortOrder
        record.updatedAt = rt.nowIso()
        touch(grapheme)
        return toSound(rt, record)
      }),
    usages: (id) =>
      rt.call('signed-in', () => {
        findGrapheme(rt.db, id)
        return usagesOf(rt.db, graphemeTargets(rt.db, id))
      }),
    soundUsages: (id, soundId) =>
      rt.call('signed-in', () => {
        findGrapheme(rt.db, id)
        findSound(rt.db, id, soundId)
        return usagesOf(rt.db, [{ type: 'sound', id: soundId }, { type: 'grapheme', id }])
      }),
    removeSound: (id, soundId) =>
      rt.call('editor', () => {
        const grapheme = findGrapheme(rt.db, id)
        findSound(rt.db, id, soundId)
        refuseIfReferenced(rt.db, [{ type: 'sound', id: soundId }, { type: 'grapheme', id }], 'This sound')
        const users = wordsUsing(rt.db, [soundId])
        if (users.length) throw conflict(`This sound is used by ${usedBy(users)} and cannot be removed`)
        rt.db.sounds = rt.db.sounds.filter((s) => s.id !== soundId)
        touch(grapheme)
      }),
    uploadSoundAudio: (id, soundId, file, note) =>
      withUpload(rt, file, 'audio', (stored) => {
        const grapheme = findGrapheme(rt.db, id)
        const record = findSound(rt.db, id, soundId)
        recordAudio(rt.db, { assetId: id, assetType: 'grapheme', soundId }, record.audio, stored, uploadedNow(rt, note))
        record.audio = stored
        record.updatedAt = rt.nowIso()
        touch(grapheme)
        return toSound(rt, record)
      }),
    removeSoundAudio: (id, soundId) =>
      rt.call('editor', () => {
        const grapheme = findGrapheme(rt.db, id)
        const record = findSound(rt.db, id, soundId)
        if (!record.audio) throw notFound('This sound has no audio')
        keepServed(rt.db, { assetId: id, assetType: 'grapheme', soundId }, record.audio)
        record.audio = null
        record.updatedAt = rt.nowIso()
        touch(grapheme)
      }),
    soundAudioUrl: (id, soundId) =>
      rt.db.sounds.find((s) => s.id === soundId && s.graphemeId === id)?.audio?.dataUrl ?? '',
  }
}

export function mockPhonemes(rt: MockRuntime): PhonemesApi {
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        return rt.db.phonemes
          .filter((p) => p.languageCode === code)
          .sort((a, b) => a.label.localeCompare(b.label))
          .map(toPhoneme)
      }),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const label = requireText(input.label, 'Label')
        ensureUniquePhoneme(rt.db, languageCode, label)
        const now = rt.nowIso()
        const record: PhonemeRecord = {
          id: newUuid(rt.db),
          languageCode,
          label,
          ipa: input.ipa?.trim() || null,
          createdAt: now,
          updatedAt: now,
        }
        rt.db.phonemes.push(record)
        return toPhoneme(record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findPhoneme(rt.db, id)
        if (patch.label !== undefined) {
          const label = requireText(patch.label, 'Label')
          ensureUniquePhoneme(rt.db, record.languageCode, label, id)
          record.label = label
        }
        if (patch.ipa !== undefined) record.ipa = patch.ipa?.trim() || null
        record.updatedAt = rt.nowIso()
        return toPhoneme(record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        const record = findPhoneme(rt.db, id)
        const used = rt.db.sounds.filter((s) => s.phonemeId === id).length
        if (used) throw conflict(`Phoneme "${record.label}" is used by ${plural(used, 'sound')} and cannot be deleted`)
        rt.db.phonemes = rt.db.phonemes.filter((p) => p.id !== id)
      }),
  }
}

export function mockWords(rt: MockRuntime): WordsApi {
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        return rt.db.words
          .filter((w) => w.languageCode === code)
          .sort(byText)
          .map((w) => toWord(rt, w))
      }),
    get: (id) => rt.call('signed-in', () => toWord(rt, findWord(rt.db, id))),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const text = requireText(input.text, 'Text')
        const segments = checkSegments(rt.db, languageCode, input.segments)
        const gloss = checkGloss(input.gloss)
        const tags = checkTags(input.tags ?? [])
        ensureUniqueWord(rt.db, languageCode, text)
        const now = rt.nowIso()
        const record: WordRecord = {
          id: newUuid(rt.db),
          languageCode,
          text,
          audio: null,
          gloss,
          tags,
          segments,
          createdAt: now,
          updatedAt: now,
        }
        rt.db.words.push(record)
        return toWord(rt, record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findWord(rt.db, id)
        if (patch.text !== undefined) {
          const text = requireText(patch.text, 'Text')
          ensureUniqueWord(rt.db, record.languageCode, text, id)
          record.text = text
        }
        if (patch.segments !== undefined) record.segments = checkSegments(rt.db, record.languageCode, patch.segments)
        if (patch.gloss !== undefined) record.gloss = checkGloss(patch.gloss)
        if (patch.tags !== undefined) record.tags = checkTags(patch.tags)
        record.updatedAt = rt.nowIso()
        return toWord(rt, record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        findWord(rt.db, id)
        refuseIfReferenced(rt.db, [{ type: 'word', id }], 'This word')
        rt.db.words = rt.db.words.filter((w) => w.id !== id)
      }),
    usages: (id) =>
      rt.call('signed-in', () => {
        findWord(rt.db, id)
        return usagesOf(rt.db, [{ type: 'word', id }])
      }),
    uploadAudio: (id, file, note) =>
      withUpload(rt, file, 'audio', (stored) => {
        const record = findWord(rt.db, id)
        recordAudio(rt.db, { assetId: id, assetType: 'word', soundId: null }, record.audio, stored, uploadedNow(rt, note))
        record.audio = stored
        record.updatedAt = rt.nowIso()
        return toWord(rt, record)
      }),
    removeAudio: (id) =>
      rt.call('editor', () => {
        const record = findWord(rt.db, id)
        if (!record.audio) throw notFound('This word has no audio')
        keepServed(rt.db, { assetId: id, assetType: 'word', soundId: null }, record.audio)
        record.audio = null
        record.updatedAt = rt.nowIso()
      }),
    audioUrl: (id) => rt.db.words.find((w) => w.id === id)?.audio?.dataUrl ?? '',
  }
}
