import type { LanguageAppsApi } from '../CmsApi'
import { APP_STATES, GAME_MANIFEST_STATES, type AppPackRef, type AppProblem, type ChosenPack, type LanguageApp, type LanguageAppList } from '../types'
import { array, boolean, DecodeError, isRecord, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import type { Transport } from './transport'

const KINDS = ['engine', 'core', 'lang'] as const

const packRef: Decoder<AppPackRef> = object({ id: string, kind: oneOf(KINDS), version: number })

export const chosenPack: Decoder<ChosenPack> = object({ kind: oneOf(KINDS), id: string, version: number, size: nullable(number) })

/** A known problem code read with its fields. */
const knownProblem = (code: string, value: Record<string, unknown>, path: string): AppProblem | null => {
  switch (code) {
    case 'missing-runtime':
      return { code, missing: oneOf(['engine-pack', 'engine-record'])(value['missing'], `${path}.missing`) }
    case 'invalid-engine-settings':
      return { code, field: string(value['field'], `${path}.field`), reason: string(value['reason'], `${path}.reason`) }
    case 'missing-book-pack':
      return { code, bookSlug: string(value['bookSlug'], `${path}.bookSlug`) }
    case 'missing-icon':
    case 'pack-not-ready':
      return { code, pack: packRef(value['pack'], `${path}.pack`) }
    default:
      return null
  }
}

/**
 * The API's problems are an open union: a known code is read with its fields; any other code, or a known one whose
 * fields have changed shape, is kept as `other`, so one new or changed problem never fails the whole list (T015).
 */
export const problem: Decoder<AppProblem> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'an object')
  const code = string(value['code'], `${path}.code`)
  try {
    return knownProblem(code, value, path) ?? { code: 'other', unknownCode: code }
  } catch (error) {
    if (error instanceof DecodeError) return { code: 'other', unknownCode: code }
    throw error
  }
}

const app: Decoder<LanguageApp> = (value, path) => {
  const fields = object({
    appKey: string,
    appId: string,
    engineSlug: string,
    bookSlug: nullable(string),
    state: oneOf(APP_STATES),
    title: string,
    defaultTitle: string,
    isDefaultTitle: boolean,
    order: nullable(number),
    packs: array(chosenPack),
    icon: nullable(object({ path: string, size: number, sha256: string })),
    problems: array(problem),
    visible: boolean,
  })(value, path)
  const { icon, ...rest } = fields
  return { ...rest, hasIcon: icon !== null }
}

const appList: Decoder<LanguageAppList> = object({
  langCode: string,
  apps: array(app),
  visibleCount: number,
  // Git Issue 124: the language manifest the list is; an older API leaves it out (the API's Git Issue 121), or its state (Git Issue 122).
  manifest: withDefault(nullable(object({ id: string, version: number, state: withDefault(nullable(oneOf(GAME_MANIFEST_STATES)), null) })), null),
})

/** Spec 024: a language's app list and its overrides (the API's CLT-213 routes). */
export function httpLanguageApps(transport: Transport): LanguageAppsApi {
  const base = (code: string) => `/api/languages/${encodeURIComponent(code)}/apps`
  const one = (code: string, appKey: string) => `${base(code)}/${encodeURIComponent(appKey)}`
  return {
    list: (code) => transport.request('GET', base(code), appList),
    setState: (code, appKey, state) => transport.request('PUT', `${one(code, appKey)}/state`, appList, { body: { state } }),
    setTitle: (code, appKey, title) => transport.request('PUT', `${one(code, appKey)}/title`, appList, { body: { title } }),
    setOrder: (code, appKeys) => transport.request('PUT', `${base(code)}/order`, appList, { body: { appKeys } }),
    reset: (code, appKey) => transport.send('DELETE', `${one(code, appKey)}/override`),
  }
}
