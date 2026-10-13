import type { AppContentsApi, AppsApi } from '../CmsApi'
import { buildLaunchUrl } from '../launchUrl'
import { array } from './decode'
import { app, appContent, appSummary, contentSummary } from './dto'
import type { Transport } from './transport'

const appPath = (id: string) => `/api/apps/${encodeURIComponent(id)}`
const contentsPath = (appId: string) => `${appPath(appId)}/contents`
const contentPath = (appId: string, contentId: string) => `${contentsPath(appId)}/${encodeURIComponent(contentId)}`

/** Apps (spec 008, contract v2 §2 and §4: `/api/apps`). */
export function httpApps(transport: Transport): AppsApi {
  return {
    list: () => transport.request('GET', '/api/apps', array(appSummary)),
    get: (id) => transport.request('GET', appPath(id), app),
    // Without an uploaded schema, `schema` is left out and the API loads it from the app (contract v2 §4).
    create: (input) =>
      transport.request('POST', '/api/apps', app, {
        body: { name: input.name, url: input.url, ...(input.schema === undefined ? {} : { schema: input.schema }) },
      }),
    // Only the fields the patch sets, so the server changes nothing else.
    update: (id, patch) =>
      transport.request('PATCH', appPath(id), app, {
        body: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.url === undefined ? {} : { url: patch.url }),
          ...(patch.schema === undefined ? {} : { schema: patch.schema }),
        },
      }),
    remove: (id) => transport.send('DELETE', appPath(id)),
    reloadSchema: (id) => transport.request('POST', `${appPath(id)}/schema/reload`, app),
  }
}

/**
 * An app's contents (spec 008, contract §2: `/api/apps/:id/contents`). Launch addresses point at the public document
 * route of the same API (`baseUrl`), made absolute against the CMS's origin (research R3).
 */
export function httpAppContents(transport: Transport, baseUrl: string): AppContentsApi {
  return {
    list: (appId, langCode) =>
      transport.request('GET', contentsPath(appId), array(contentSummary), langCode === undefined ? {} : { query: { lang: langCode } }),
    get: (appId, contentId) => transport.request('GET', contentPath(appId, contentId), appContent),
    create: (appId, input) =>
      transport.request('POST', contentsPath(appId), appContent, {
        body: { name: input.name, langCode: input.langCode, data: input.data },
      }),
    update: (appId, contentId, patch) =>
      transport.request('PATCH', contentPath(appId, contentId), appContent, {
        body: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.langCode === undefined ? {} : { langCode: patch.langCode }),
          ...(patch.data === undefined ? {} : { data: patch.data }),
        },
      }),
    remove: (appId, contentId) => transport.send('DELETE', contentPath(appId, contentId)),
    launchUrl: (appUrl, contentId) => buildLaunchUrl({ appUrl, apiBaseUrl: baseUrl, contentId, origin: window.location.origin }),
  }
}
