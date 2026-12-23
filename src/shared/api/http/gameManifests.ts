import type { GameManifestsApi } from '../CmsApi'
import {
  GAME_MANIFEST_PURPOSES,
  GAME_MANIFEST_STATES,
  type AvailableGame,
  type GameManifest,
  type GameManifestEntry,
  type GameManifestSummary,
  type ItemKind,
  type ManifestCheck,
  type ManifestPart,
  type ManifestProblem,
} from '../types'
import { array, boolean, DecodeError, isRecord, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import { problem } from './languageApps'
import type { Transport } from './transport'

const KINDS: readonly ItemKind[] = ['engine', 'core', 'lang']
const CHECK_STATUSES = ['complete', 'warnings', 'blocking', 'no-requirements', 'check-failed'] as const

const summaryFields = {
  id: string,
  purpose: oneOf(GAME_MANIFEST_PURPOSES),
  // Git Issue 124: an API from before manifest states (Git Issue 122) publishes every manifest, so none sends a state.
  state: withDefault(oneOf(GAME_MANIFEST_STATES), 'production'),
  langCode: string,
  name: string,
  description: string,
  version: number,
  entryCount: number,
  visibleCount: number,
  problemCount: number,
  createdAt: string,
  createdBy: string,
  updatedAt: string,
  updatedBy: string,
}

const summary: Decoder<GameManifestSummary> = object(summaryFields)

const part: Decoder<ManifestPart> = object({
  kind: oneOf(KINDS),
  pinned: nullable(object({ id: string, version: number, ready: boolean })),
  newest: nullable(object({ id: string, version: number })),
  newerAvailable: boolean,
})

/** `pinned-version-missing` (the manifest's own code) on top of the language app list's problems, an unknown code kept. */
const manifestProblem: Decoder<ManifestProblem> = (value, path) => {
  if (isRecord(value) && value['code'] === 'pinned-version-missing') {
    try {
      return { code: 'pinned-version-missing', kind: oneOf(KINDS)(value['kind'], `${path}.kind`), itemId: string(value['itemId'], `${path}.itemId`) }
    } catch (error) {
      if (error instanceof DecodeError) return { code: 'other', unknownCode: 'pinned-version-missing' }
      throw error
    }
  }
  return problem(value, path)
}

const check: Decoder<ManifestCheck> = object({ status: oneOf(CHECK_STATUSES), message: nullable(string) })

const entry: Decoder<GameManifestEntry> = (value, path) => {
  const fields = object({
    appKey: string,
    appId: string,
    engine: string,
    book: nullable(string),
    position: number,
    title: string,
    defaultTitle: string,
    isDefaultTitle: boolean,
    enabled: boolean,
    packs: array(part),
    icon: nullable(object({ path: string, size: number, sha256: string })),
    problems: array(manifestProblem),
    visible: boolean,
    check: withDefault(nullable(check), null),
  })(value, path)
  const { icon, packs, ...rest } = fields
  return { ...rest, parts: packs, hasIcon: icon !== null }
}

const available: Decoder<AvailableGame> = object({
  appKey: string,
  engine: string,
  book: nullable(string),
  defaultTitle: string,
  newest: array(object({ kind: oneOf(KINDS), id: string, version: number })),
})

const manifest: Decoder<GameManifest> = object({ ...summaryFields, entries: array(entry), available: array(available) })

const list = object({ items: array(summary) })

/** Git Issue 123: manifests (cl-cms-express-api `/api/game-manifests`). */
export function httpGameManifests(transport: Transport): GameManifestsApi {
  const one = (id: string) => `/api/game-manifests/${encodeURIComponent(id)}`
  const entryPath = (id: string, appKey: string) => `${one(id)}/entries/${encodeURIComponent(appKey)}`
  return {
    list: async () => (await transport.request('GET', '/api/game-manifests', list)).items,
    get: (id) => transport.request('GET', one(id), manifest, { query: { include: 'checks' } }),
    addEntry: (id, appKey, expectedVersion) =>
      transport.request('POST', `${one(id)}/entries`, manifest, { body: { appKey, expectedVersion } }),
    removeEntry: (id, appKey, expectedVersion) =>
      transport.request('DELETE', entryPath(id, appKey), manifest, { query: { expectedVersion: String(expectedVersion) } }),
    pin: (id, appKey, kind, itemId, expectedVersion) =>
      transport.request('PUT', `${entryPath(id, appKey)}/pins/${kind}`, manifest, { body: { itemId, expectedVersion } }),
    // Git Issue 116: the manifest's own writes and the games' on/off, title and order.
    create: (input) => transport.request('POST', '/api/game-manifests', manifest, { body: input }),
    update: (id, change, expectedVersion) => transport.request('PATCH', one(id), manifest, { body: { ...change, expectedVersion } }),
    remove: (id, expectedVersion) => transport.send('DELETE', one(id), { query: { expectedVersion: String(expectedVersion) } }),
    changeEntry: (id, appKey, change, expectedVersion) =>
      transport.request('PATCH', entryPath(id, appKey), manifest, { body: { ...change, expectedVersion } }),
    order: (id, appKeys, expectedVersion) => transport.request('PUT', `${one(id)}/order`, manifest, { body: { appKeys, expectedVersion } }),
    // Git Issue 122: promote (Development to QA) and move back (QA to Development).
    promote: (id, expectedVersion) => transport.request('POST', `${one(id)}/promotion`, manifest, { body: { expectedVersion } }),
    demote: (id, expectedVersion) => transport.request('POST', `${one(id)}/demotion`, manifest, { body: { expectedVersion } }),
  }
}
