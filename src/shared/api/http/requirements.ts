import type { RequirementsApi } from '../CmsApi'
import type {
  RequirementFilter,
  RequirementLogEntry,
  RequirementScope,
  RequirementValidation,
} from '../types'
import { array, boolean, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import type { Transport } from './transport'

const severity = oneOf(['blocking', 'warning'])
const assetType = oneOf(['grapheme', 'phoneme', 'syllable', 'word', 'sentence'])
const status = oneOf(['complete', 'warnings', 'blocking'])
const checkStatus = oneOf(['complete', 'warnings', 'blocking', 'no-requirements'])
const savedSource = oneOf(['admin', 'import', 'package'])
const listSource = oneOf(['admin', 'import', 'package', 'built-in', 'dry-run'])
const validationType = oneOf(['audioRequired', 'maxTextLength', 'maxStones'])
const optionalString = withDefault<string | undefined>(string, undefined)

const validation: Decoder<RequirementValidation> = (value, path) => {
  const { type } = object({ type: validationType })(value, path)
  switch (type) {
    case 'audioRequired':
      return object({ type: oneOf(['audioRequired']), severity })(value, path)
    case 'maxTextLength':
      return object({ type: oneOf(['maxTextLength']), severity, max: number })(value, path)
    case 'maxStones':
      return object({ type: oneOf(['maxStones']), severity, max: number })(value, path)
    default: {
      const unknown: never = type
      return unknown
    }
  }
}

const filter: Decoder<RequirementFilter> = (value, path) => {
  const { tag, usedBy } = object({ tag: optionalString, usedBy: optionalString })(value, path)
  return { ...(tag === undefined ? {} : { tag }), ...(usedBy === undefined ? {} : { usedBy }) }
}

const rule = object({
  key: string,
  label: string,
  assetType,
  filter,
  minCount: number,
  allMustPass: withDefault(boolean, false),
  validations: array(validation),
})
const scopeFields = { engineSlug: string, coreSlug: nullable(string) }
const versionFields = {
  ...scopeFields,
  revision: number,
  note: string,
  source: savedSource,
  active: boolean,
  savedAt: string,
  savedBy: string,
}

const list = object({
  ...scopeFields,
  revision: nullable(number),
  source: listSource,
  note: string,
  rules: array(rule),
  savedAt: nullable(string),
  savedBy: nullable(string),
})
const version = object({ ...versionFields, rules: array(rule) })
const versions = object({ versions: array(object({ ...versionFields, ruleCount: number })) })
const imported = object({ ...versionFields, rules: array(rule), created: boolean })

const logEntry: Decoder<RequirementLogEntry> = (value, path) =>
  object({ action: oneOf(['saved', 'activated']) })(value, path).action === 'saved'
    ? object({ action: oneOf(['saved']), at: string, by: string, revision: number, source: savedSource, note: string })(value, path)
    : object({ action: oneOf(['activated']), at: string, by: string, revision: number, previousRevision: nullable(number) })(
        value,
        path,
      )
const log = object({ entries: array(logEntry) })

const listRef = object({ revision: nullable(number), source: listSource })
const failedChecks = array(object({ type: validationType, severity, measured: withDefault(nullable(number), null) }))
const failure = object({ id: string, key: string, text: string, failed: failedChecks })
const ruleResult = object({
  key: string,
  label: string,
  assetType,
  needed: number,
  allMustPass: boolean,
  matching: number,
  passing: number,
  short: number,
  status,
  failures: array(failure),
  origin: oneOf(['engine', 'core']),
  replaces: withDefault(boolean, false),
  note: withDefault(nullable(string), null),
})
const check = object({
  ...scopeFields,
  languageCode: string,
  engineList: nullable(listRef),
  coreList: nullable(listRef),
  status: checkStatus,
  rules: array(ruleResult),
})

// CLT-130: a language's asset set and its apps' checks.
const appCheckStatus = oneOf(['complete', 'warnings', 'blocking', 'no-requirements', 'check-failed'])
/** One app's check in one language (CLT-130); the activity library's language tier carries it too (Git Issue #46). */
export const appAssetCheck = object({
  appId: string,
  engine: string,
  book: nullable(string),
  title: string,
  status: appCheckStatus,
  message: nullable(string),
  rules: array(
    object({
      key: string,
      label: string,
      assetType,
      needed: number,
      matching: number,
      passing: number,
      short: number,
      status,
      note: withDefault(nullable(string), null),
      failing: array(object({ key: string, text: string, failed: failedChecks })),
    }),
  ),
})
const languageAssets = object({
  langCode: string,
  published: boolean,
  assets: array(object({ key: string, type: assetType, size: nullable(number) })),
  estimate: object({ bytes: number, unknownSizes: number, note: string }),
  apps: array(appAssetCheck),
})

const base = ({ engineSlug, coreSlug }: RequirementScope): string =>
  `/api/requirements/${encodeURIComponent(engineSlug)}${coreSlug === null ? '' : `/cores/${encodeURIComponent(coreSlug)}`}`

/** Game asset requirements (POC, CLT-129): the same routes serve an engine's list and a book's (D2). */
export function httpRequirements(transport: Transport): RequirementsApi {
  return {
    get: (scope) => transport.request('GET', base(scope), list),
    versions: (scope) => transport.request('GET', `${base(scope)}/versions`, versions).then((body) => body.versions),
    version: (scope, revision) => transport.request('GET', `${base(scope)}/versions/${String(revision)}`, version),
    save: (scope, input) =>
      transport.request('POST', base(scope), version, {
        body: { note: input.note, rules: input.rules, baseRevision: input.baseRevision },
      }),
    activate: (scope, revision) => transport.request('POST', `${base(scope)}/versions/${String(revision)}/activate`, version),
    log: (scope) => transport.request('GET', `${base(scope)}/log`, log).then((body) => body.entries),
    check: (scope, language) => transport.request('GET', `${base(scope)}/check`, check, { query: { language } }),
    dryRun: (scope, language, rules) =>
      transport.request('POST', `${base(scope)}/dry-run`, check, { body: { language, rules } }),
    importFile: (scope, file) => transport.request('POST', `${base(scope)}/import`, imported, { body: file }),
    languageAssets: (language) => transport.request('GET', `/api/languages/${encodeURIComponent(language)}/assets`, languageAssets),
  }
}
