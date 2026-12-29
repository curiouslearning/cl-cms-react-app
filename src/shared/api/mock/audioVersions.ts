import type { AudioVersion } from '../types'
import { newUuid, type AudioVersionRecord, type MockDb, type StoredFile } from './db'
import { recordingReview } from './reviews'
import { notFound, type MockRuntime } from './runtime'

/**
 * Git Issue 39: the recordings of words, syllables, sentences and a letter's sounds, with the API's rules: a new one is the
 * next version of its item or sound, and nothing takes an earlier one away.
 */

type Slot = Pick<AudioVersionRecord, 'assetId' | 'assetType' | 'soundId'>
type Origin = Pick<AudioVersionRecord, 'note' | 'uploadedAt' | 'uploadedBy'>

const UNKNOWN: Origin = { note: null, uploadedAt: null, uploadedBy: null }

function add(db: MockDb, { assetId, assetType, soundId }: Slot, file: StoredFile, origin: Origin): void {
  const asset = [...db.words, ...db.syllables, ...db.sentences, ...db.graphemes].find((one) => one.id === assetId)
  const version = db.audioVersions.filter((v) => v.assetId === assetId && v.soundId === soundId).length + 1
  db.audioVersions.push({ id: newUuid(db), assetId, assetType, soundId, languageCode: asset?.languageCode ?? '', version, file, ...origin })
}

/** A served recording that is no version yet becomes one, its uploader and time unknown. */
export function keepServed(db: MockDb, slot: Slot, served: StoredFile | null): void {
  if (served && !db.audioVersions.some((v) => v.file === served)) add(db, slot, served, UNKNOWN)
}

/** What a new recording's writer does: the one served before is kept, the new one is the next version. */
export function recordAudio(db: MockDb, slot: Slot, before: StoredFile | null, file: StoredFile, origin: Origin): void {
  keepServed(db, slot, before)
  add(db, slot, file, origin)
}

/** A person's upload, now. */
export function uploadedNow(rt: MockRuntime, note: string | undefined): Origin {
  return { note: note?.trim() || null, uploadedAt: rt.nowIso(), uploadedBy: rt.actor() ?? 'unknown' }
}

/** The recordings an asset serves: a letter's by sound, in the sounds' order. */
function servedOf(db: MockDb, assetId: string): { readonly slot: Slot; readonly audio: StoredFile | null }[] | undefined {
  if (db.graphemes.some((g) => g.id === assetId)) {
    return db.sounds
      .filter((s) => s.graphemeId === assetId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({ slot: { assetId, assetType: 'grapheme' as const, soundId: s.id }, audio: s.audio }))
  }
  if (db.phonemes.some((p) => p.id === assetId)) return []
  const one = (assetType: Slot['assetType'], record: { readonly audio: StoredFile | null } | undefined) =>
    record && [{ slot: { assetId, assetType, soundId: null }, audio: record.audio }]
  return (
    one('word', db.words.find((w) => w.id === assetId)) ??
    one('syllable', db.syllables.find((s) => s.id === assetId)) ??
    one('sentence', db.sentences.find((s) => s.id === assetId))
  )
}

/** `content` is the item's now, for its recordings' review states. */
export function audioVersionsOf(rt: MockRuntime, assetId: string, content: string): AudioVersion[] {
  const { db } = rt
  const served = servedOf(db, assetId)
  if (!served) throw notFound('Asset not found')
  for (const { slot, audio } of served) keepServed(db, slot, audio)
  const order = served.map((s) => s.slot.soundId)
  // A removed sound's recordings come last.
  const place = (soundId: string | null) => (order.includes(soundId) ? order.indexOf(soundId) : order.length)
  return db.audioVersions
    .filter((v) => v.assetId === assetId)
    .sort((a, b) => place(a.soundId) - place(b.soundId) || (a.soundId ?? '').localeCompare(b.soundId ?? '') || b.version - a.version)
    .map(({ file, languageCode: _language, ...v }) => ({
      ...v,
      current: served.some((s) => s.audio === file),
      contentType: file.type,
      bytes: null,
      uploadedBy: rt.user?.role === 'contributor' ? null : v.uploadedBy,
      review: recordingReview(db, v.id, content),
      fileUrl: file.dataUrl,
    }))
}
