/**
 * Decoders for the language library contract (cl-cms-express-api spec 019, contract §1 to §3). Audio addresses arrive as
 * stable relative paths; they are made absolute against the API base and versioned with the asset's `updatedAt`, so a
 * replaced recording is not served from the browser cache. Unknown fields are dropped.
 */
import {
  ASSET_TYPES,
  type AssetDetailPart,
  type AssetType,
  type CreatedSnapshot,
  type LibraryAssetDetail,
  type LibraryAssetSummary,
  type LibrarySnapshot,
  type LibrarySnapshotDetail,
  type LibrarySummary,
  type Page,
  type SnapshotItem,
  type SoundView,
} from '../types'
import { array, boolean, DecodeError, isRecord, nullable, number, object, oneOf, string, type Decoder } from './decode'
import { versioned } from './graphemes'
import { integer } from './schemaDto'

const optionalString = nullable(string)
const assetType: Decoder<AssetType> = oneOf(ASSET_TYPES)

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

const snapshotItem: Decoder<SnapshotItem> = object({
  assetId: string,
  type: assetType,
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
    createdAt: string,
    updatedAt: string,
  })
  return (value: unknown, path: string): LibraryAssetSummary => {
    const decoded = base(value, path)
    return { ...decoded, audioUrl: absolute(decoded.audioUrl, decoded.updatedAt) }
  }
}

const phonemeRef = object({ id: string, label: string, ipa: optionalString })

/**
 * The library's decoders for one API base. `baseUrl` is the origin (and optional path) the client talks to, `''` for the
 * same origin.
 */
export function libraryDecoders(baseUrl: string) {
  const absolute = (path: string | null, version: string): string | null => {
    if (path === null) return null
    return versioned(/^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `${baseUrl}${path}`, version)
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

  const detail: Decoder<LibraryAssetDetail> = (value, path) => {
    const summary = asset(value, path)
    if (!isRecord(value)) throw new DecodeError(path, 'an object')
    return {
      ...summary,
      detail: detailPart(summary.updatedAt)(value['detail'], `${path}.detail`),
      usedBy: usedBy(value['usedBy'], `${path}.usedBy`),
    }
  }

  return { asset, detail }
}
