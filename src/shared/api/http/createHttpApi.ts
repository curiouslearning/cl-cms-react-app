import type { CmsApi } from '../CmsApi'
import { NotImplementedError } from '../errors'
import { httpContent } from './content'
import { httpLanguages } from './languages'
import { httpManifests } from './manifests'
import { createClientMemory } from './memory'
import { httpPublish } from './publish'
import { httpSession } from './session'
import { httpSlugs } from './slugs'
import { httpTokens } from './tokens'
import { createTransport, type FetchLike } from './transport'
import { httpUsers } from './users'

export interface HttpApiOptions {
  /** Origin (and optional path) of the CMS API; `''` means same origin (the dev proxy). No trailing slash. */
  readonly baseUrl: string
  /** Defaults to the browser's `fetch`; injectable for tests. */
  readonly fetch?: FetchLike
}

const browserFetch: FetchLike = (input, init) => window.fetch(input, init)

/** Operations the API doesn't offer yet (its spec 003; tasks T017–T021 here). */
const pending = (operation: string) => () => Promise.reject(new NotImplementedError(operation))

/** An image URL that can never load (research §R7). */
export const UNLOADABLE_ICON = 'data:image/gif;base64,'

/**
 * The client for cl-express-api (contract: specs/003-http-client/contracts/http-mapping.md): 39 operations over HTTP
 * and five explicit stubs for what the API doesn't offer yet. No page or component changes.
 */
export function createHttpApi({ baseUrl, fetch = browserFetch }: HttpApiOptions): CmsApi {
  const transport = createTransport({ baseUrl, fetch })
  const memory = createClientMemory()
  return {
    session: httpSession(transport, baseUrl),
    languages: httpLanguages(transport),
    content: {
      ...httpContent(transport),
      // Stub until the API serves icons (its spec 003): an empty image fails to load, so the play glyph shows.
      iconUrl: () => UNLOADABLE_ICON,
      previewInfo: pending('content.previewInfo'),
    },
    slugs: httpSlugs(transport),
    uploads: {
      uploadEngine: pending('uploads.uploadEngine'),
      uploadCore: pending('uploads.uploadCore'),
      uploadLanguagePack: pending('uploads.uploadLanguagePack'),
    },
    manifests: httpManifests(transport, memory),
    publish: httpPublish(transport, memory),
    tokens: httpTokens(transport),
    users: httpUsers(transport),
  }
}
