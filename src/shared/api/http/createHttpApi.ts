import type { CmsApi } from '../CmsApi'
import { httpContent } from './content'
import { httpLanguages } from './languages'
import { httpManifests } from './manifests'
import { createClientMemory } from './memory'
import { httpPublish } from './publish'
import { httpSession } from './session'
import { httpSlugs } from './slugs'
import { httpTokens } from './tokens'
import { createTransport, type FetchLike } from './transport'
import { httpUploads } from './uploads'
import { httpUsers } from './users'

export interface HttpApiOptions {
  /** Origin (and optional path) of the CMS API; `''` means same origin (the dev proxy). `createApi` strips a trailing slash. */
  readonly baseUrl: string
  /** Defaults to the browser's `fetch`; injectable for tests. */
  readonly fetch?: FetchLike
}

const browserFetch: FetchLike = (input, init) => window.fetch(input, init)



/**
 * The client for cl-cms-express-api contract v0.3.0 (specs/003-http-client/contracts/http-mapping.md): all 44 `CmsApi`
 * members. No page or component changes.
 */
export function createHttpApi({ baseUrl, fetch = browserFetch }: HttpApiOptions): CmsApi {
  const transport = createTransport({ baseUrl, fetch })
  const memory = createClientMemory()
  return {
    session: httpSession(transport, baseUrl),
    languages: httpLanguages(transport),
    content: httpContent(transport, baseUrl, fetch),
    slugs: httpSlugs(transport),
    uploads: httpUploads(transport),
    manifests: httpManifests(transport, memory),
    publish: httpPublish(transport, memory),
    tokens: httpTokens(transport),
    users: httpUsers(transport),
  }
}
