import type { ActivityLibraryApi } from '../CmsApi'
import { ACTIVITY_KINDS, APP_STATES, ORIENTATIONS } from '../types'
import { array, boolean, nullable, number, object, oneOf, string } from './decode'
import { chosenPack, problem } from './languageApps'
import { appAssetCheck } from './requirements'
import type { Transport } from './transport'

const kind = oneOf(ACTIVITY_KINDS)

const tierVersion = object({
  id: string,
  version: number,
  versionNotes: string,
  size: number,
  packBytes: nullable(number),
  fileCount: nullable(number),
  hasIcon: boolean,
  uploadedBy: nullable(string),
  createdAt: string,
})
const tierSummary = object({ count: number, newest: nullable(tierVersion) })
const language = object({ langCode: string, languageDisplayName: nullable(string), lang: tierSummary })
const bookFields = { slug: string, title: string, initialized: boolean, core: tierSummary, languages: array(language) }
const engineFields = { slug: string, title: string, kind, initialized: boolean, engine: tierSummary, languages: array(language) }

const requirements = nullable(
  object({ source: oneOf(['admin', 'import', 'package', 'built-in', 'dry-run']), revision: nullable(number), ruleCount: number }),
)

const tree = object({ engines: array(object({ ...engineFields, books: array(object(bookFields)) })) })

const engineDetail = object({
  ...engineFields,
  settings: nullable(object({ orientation: oneOf(ORIENTATIONS), userType: string, cacheable: boolean, urlTemplate: string })),
  versions: array(tierVersion),
  requirements,
  books: array(object({ ...bookFields, versions: array(tierVersion), requirements })),
})

const languageDetail = object({
  engine: object({ slug: string, title: string, kind }),
  book: nullable(object({ slug: string, title: string })),
  language: object({ code: string, displayName: nullable(string) }),
  versions: array(tierVersion),
  app: nullable(
    object({
      appKey: string,
      state: oneOf(APP_STATES),
      title: string,
      visible: boolean,
      problems: array(problem),
      packs: array(chosenPack),
    }),
  ),
  library: nullable(appAssetCheck),
})

/** Git Issue #46 (F6): the activity library's three reads (cl-cms-express-api `/api/activity-library`). */
export function httpActivityLibrary(transport: Transport): ActivityLibraryApi {
  const engine = (slug: string) => `/api/activity-library/${encodeURIComponent(slug)}`
  return {
    tree: () => transport.request('GET', '/api/activity-library', tree),
    engine: (slug) => transport.request('GET', engine(slug), engineDetail),
    language: (slug, code, book) =>
      transport.request(
        'GET',
        `${engine(slug)}/languages/${encodeURIComponent(code)}`,
        languageDetail,
        book === null ? undefined : { query: { book } },
      ),
  }
}
