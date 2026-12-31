/**
 * Decoders for the language library contract (cl-cms-express-api spec 019, contract §1 to §3). Audio addresses arrive as
 * stable relative paths; they are made absolute against the API base and versioned with the asset's `updatedAt`, so a
 * replaced recording is not served from the browser cache. Unknown fields are dropped.
 */
import {
  ASSET_TYPES,
  type AssetDetailPart,
  type AssetReview,
  type AssetType,
  type AudioVersion,
  type CreatedSnapshot,
  type CurrentReview,
  type LibraryAssetDetail,
  type LibraryAssetSummary,
  type LibrarySnapshot,
  type LibrarySnapshotDetail,
  type LibrarySummary,
  MEDIA_DRAFT_ASSET_TYPES,
  MEDIA_DRAFT_FIELDS,
  MEDIA_DRAFT_STATUSES,
  type MediaDraft,
  type Page,
  RECORDED_TYPES,
  type RecordingWorklist,
  REVIEW_STATES,
  type ReviewState,
  type SnapshotItem,
  type SnapshotItemType,
  type SoundView,
} from '../types'
import { array, boolean, DecodeError, isRecord, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import { versioned } from './graphemes'
import { integer } from './schemaDto'

const optionalString = nullable(string)
const assetType: Decoder<AssetType> = oneOf(ASSET_TYPES)

export const reviewState: Decoder<ReviewState> = oneOf(REVIEW_STATES)
const NOT_REVIEWED: CurrentReview = { state: 'notReviewed', reviewedAt: null, changedSince: false }
/** Git Issue 40, an item's or a recording's: Not reviewed from an API without review states, and for a UI text, which has none. */
const currentReview: Decoder<CurrentReview> = (value, path) =>
  withDefault(nullable(object({ state: reviewState, reviewedAt: optionalString, changedSince: boolean })), null)(value, path) ?? NOT_REVIEWED

/** Git Issue 40: one entry of a review history. */
export const assetReview: Decoder<AssetReview> = object({
  id: string,
  assetId: string,
  audioVersionId: optionalString,
  state: nullable(reviewState),
  comment: optionalString,
  via: oneOf(['session', 'bearer'] as const),
  createdAt: string,
  createdBy: optionalString,
})

function counts<T>(decoder: Decoder<T>): Decoder<Readonly<Record<AssetType, T>>> {
  return object({ grapheme: decoder, phoneme: decoder, syllable: decoder, word: decoder, sentence: decoder })
}

export const librarySummary: Decoder<LibrarySummary> = object({
  languageCode: string,
  counts: counts(object({ total: integer, missingAudio: integer })),
  latestSnapshotId: optionalString,
})

const snapshotFields = {
  id: string,
  languageCode: string,
  day: string,
  n: integer,
  digest: string,
  assetCount: integer,
  counts: counts(integer),
  createdAt: string,
  createdBy: optionalString,
}

export const librarySnapshot: Decoder<LibrarySnapshot> = object(snapshotFields)

/** A snapshot also lists the parent app's UI text (Git Issue #43). */
const snapshotItemType: Decoder<SnapshotItemType> = oneOf<SnapshotItemType>([...ASSET_TYPES, 'ui_text'])

const snapshotItem: Decoder<SnapshotItem> = object({
  assetId: string,
  type: snapshotItemType,
  key: string,
  text: string,
  contentFingerprint: string,
  audioFingerprint: optionalString,
})

export const librarySnapshotDetail: Decoder<LibrarySnapshotDetail> = object({ ...snapshotFields, items: array(snapshotItem) })

/** The POST answer: the snapshot and whether it is the latest one, returned because nothing changed. */
export const createdSnapshot: Decoder<CreatedSnapshot> = object({ ...snapshotFields, items: array(snapshotItem), unchanged: boolean })

export function page<T>(item: Decoder<T>): Decoder<Page<T>> {
  return object({ items: array(item), total: integer, limit: integer, offset: integer })
}

const summaryFields = (absolute: (path: string | null, version: string) => string | null) => {
  const base = object({
    id: string,
    key: string,
    type: assetType,
    languageCode: string,
    text: string,
    gloss: optionalString,
    pronunciation: optionalString,
    tags: array(string),
    audioState: oneOf(['linked', 'missing'] as const),
    audioUrl: optionalString,
    soundsWithAudio: nullable(integer),
    soundsTotal: nullable(integer),
    usedByApps: array(object({ appId: string, appName: string })),
    // Git Issue 83: 0 from an API without it.
    pendingMediaDrafts: withDefault(integer, 0),
    review: currentReview,
    createdAt: string,
    updatedAt: string,
  })
  return (value: unknown, path: string): LibraryAssetSummary => {
    const decoded = base(value, path)
    return { ...decoded, audioUrl: absolute(decoded.audioUrl, decoded.updatedAt) }
  }
}

const phonemeRef = object({ id: string, label: string, ipa: optionalString })

/** Git Issue 41. */
export const recordingWorklist: Decoder<RecordingWorklist> = object({
  languageCode: string,
  counts: object({ grapheme: integer, syllable: integer, word: integer, sentence: integer }),
  games: array(
    object({
      appId: string,
      title: string,
      status: oneOf(['complete', 'warnings', 'blocking', 'no-requirements', 'check-failed'] as const),
      message: optionalString,
      short: integer,
      toRecord: integer,
      notInLibrary: integer,
    }),
  ),
  // An API rolled back to before it answers without: the page then shows no lines.
  toCreate: withDefault(
    array(
      object({
        type: oneOf(RECORDED_TYPES),
        upTo: integer,
        tag: nullable(string),
        maxTextLength: nullable(integer),
        neededBy: array(object({ appId: string, title: string })),
      }),
    ),
    [],
  ),
  items: array(
    object({
      id: string,
      key: string,
      type: oneOf(RECORDED_TYPES),
      text: string,
      gloss: optionalString,
      pronunciation: optionalString,
      neededBy: array(object({ appId: string, title: string })),
      pendingDraft: nullable(boolean),
      sounds: nullable(array(object({ id: string, phoneme: phonemeRef, pendingDraft: boolean }))),
    }),
  ),
  total: integer,
  limit: integer,
  offset: integer,
})

/**
 * The library's decoders for one API base. `baseUrl` is the origin (and optional path) the client talks to, `''` for the
 * same origin.
 */
export function libraryDecoders(baseUrl: string) {
  /**
   * An audio address, made absolute against the API base and versioned. One that does not end up on the API's own origin
   * (another host, a `data:` or `blob:` address, a protocol-relative one) is dropped, so a malformed or hostile answer
   * cannot make the browser load audio from elsewhere: the row then has no play button. (The mock hands out `data:`
   * addresses directly and does not pass through here.)
   */
  const absolute = (path: string | null, version: string): string | null => {
    if (path === null) return null
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `${baseUrl}${path}`
    try {
      const own = new URL(baseUrl === '' ? window.location.origin : baseUrl, window.location.origin).origin
      const url = new URL(candidate, window.location.origin)
      // A `blob:` address reports its creator's origin, so the scheme is checked too.
      if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.origin !== own) return null
    } catch {
      return null
    }
    return versioned(candidate, version)
  }

  const asset = summaryFields(absolute)

  const sound = (version: string): Decoder<SoundView> => {
    const base = object({
      id: string,
      graphemeId: string,
      graphemeText: string,
      phoneme: phonemeRef,
      hasAudio: boolean,
      audioUrl: optionalString,
      sortOrder: number,
    })
    return (value, path) => {
      const decoded = base(value, path)
      return { ...decoded, audioUrl: absolute(decoded.audioUrl, version) }
    }
  }

  const detailPart = (version: string): Decoder<AssetDetailPart> => {
    const sounds = array(sound(version))
    const segments = array(object({ position: integer, sound: sound(version) }))
    return (value, path) => {
      if (!isRecord(value)) throw new DecodeError(path, 'an object')
      const type = assetType(value['type'], `${path}.type`)
      switch (type) {
        case 'grapheme':
          return {
            type,
            notes: string(value['notes'], `${path}.notes`),
            hasImage: boolean(value['hasImage'], `${path}.hasImage`),
            sounds: sounds(value['sounds'], `${path}.sounds`),
          }
        case 'phoneme':
          return { type, ipa: optionalString(value['ipa'], `${path}.ipa`), sounds: sounds(value['sounds'], `${path}.sounds`) }
        case 'word':
          return { type, segments: segments(value['segments'], `${path}.segments`) }
        case 'syllable':
        case 'sentence':
          return { type }
        default: {
          const exhaustive: never = type
          return exhaustive
        }
      }
    }
  }

  const usedBy = array(
    object({
      appId: string,
      appName: string,
      contents: array(
        object({
          contentId: string,
          contentName: string,
          langCode: string,
          active: boolean,
          // The kind is a plain string: the contract does not close the set (research R10, G7).
          references: array(object({ path: string, type: string, id: string })),
        }),
      ),
    }),
  )

  const draftFields = object({
    id: string,
    assetId: string,
    assetType: oneOf(MEDIA_DRAFT_ASSET_TYPES),
    field: oneOf(MEDIA_DRAFT_FIELDS),
    soundId: optionalString,
    contentType: string,
    bytes: number,
    status: oneOf(MEDIA_DRAFT_STATUSES),
    createdAt: string,
    createdBy: string,
    reviewedBy: optionalString,
    reviewedAt: optionalString,
    // Git Issue 39: null from an API without notes.
    note: withDefault(optionalString, null),
    fileUrl: string,
  })
  /**
   * Git Issue 83: a media draft, its file address made absolute like audio (never versioned: a draft's file never
   * changes). `null` when the address is not on the API's own origin.
   */
  const draftOrNull = (value: unknown, path: string): MediaDraft | null => {
    const decoded = draftFields(value, path)
    const fileUrl = absolute(decoded.fileUrl, '')
    return fileUrl === null ? null : { ...decoded, fileUrl }
  }
  const mediaDraft: Decoder<MediaDraft> = (value, path) => {
    const decoded = draftOrNull(value, path)
    if (decoded === null) throw new DecodeError(`${path}.fileUrl`, 'an address on the API')
    return decoded
  }
  const mediaDrafts = (value: unknown, path: string): MediaDraft[] => {
    if (value === undefined) return []
    if (!Array.isArray(value)) throw new DecodeError(path, 'an array')
    return value.flatMap((item: unknown, i) => draftOrNull(item, `${path}[${String(i)}]`) ?? [])
  }

  const versionFields = object({
    id: string,
    assetId: string,
    assetType: oneOf(MEDIA_DRAFT_ASSET_TYPES),
    soundId: optionalString,
    version: integer,
    current: boolean,
    contentType: string,
    bytes: nullable(integer),
    note: optionalString,
    uploadedAt: optionalString,
    uploadedBy: optionalString,
    review: currentReview,
    fileUrl: string,
  })
  /** Git Issue 39: an asset's recordings; one whose address is not on the API's own origin is dropped, as a draft is. */
  const audioVersions: Decoder<AudioVersion[]> = (value, path) =>
    array(versionFields)(value, path).flatMap((version) => {
      const fileUrl = absolute(version.fileUrl, '')
      return fileUrl === null ? [] : [{ ...version, fileUrl }]
    })

  const detail: Decoder<LibraryAssetDetail> = (value, path) => {
    const summary = asset(value, path)
    if (!isRecord(value)) throw new DecodeError(path, 'an object')
    return {
      ...summary,
      contentMarker: withDefault(optionalString, null)(value['contentMarker'], `${path}.contentMarker`),
      detail: detailPart(summary.updatedAt)(value['detail'], `${path}.detail`),
      usedBy: usedBy(value['usedBy'], `${path}.usedBy`),
      mediaDrafts: mediaDrafts(value['mediaDrafts'], `${path}.mediaDrafts`),
    }
  }

  return { asset, detail, mediaDraft, audioVersions, absolute }
}
