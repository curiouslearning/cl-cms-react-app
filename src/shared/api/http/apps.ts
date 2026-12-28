import type { AppContentsApi, AppsApi } from '../CmsApi'
import { array } from './decode'
import { app, appContent, appSummary, contentSummary, languageVersionResult } from './dto'
import { contentVersion, contentVersionSummary, preparedContentVersion } from './schemaDto'
import type { Transport } from './transport'

const appPath = (id: string) => `/api/apps/${encodeURIComponent(id)}`
const contentsPath = (appId: string) => `${appPath(appId)}/contents`
const contentPath = (appId: string, contentId: string) => `${contentsPath(appId)}/${encodeURIComponent(contentId)}`

/** Apps (spec 008; spec 013, contract v5 §8.2: `/api/apps`). The deprecated schema bodies and reload are not used. */
export function httpApps(transport: Transport): AppsApi {
  return {
    list: () => transport.request('GET', '/api/apps', array(appSummary)),
    get: (id) => transport.request('GET', appPath(id), app),
    // Contract v5 §8.2: the definition becomes revision 1, active; without one the app has no schema yet (v5.1).
    create: (input) =>
      transport.request('POST', '/api/apps', app, {
        body: { name: input.name, url: input.url, ...(input.definition === undefined ? {} : { definition: input.definition }) },
      }),
    // Only the fields the patch sets, so the server changes nothing else.
    update: (id, patch) =>
      transport.request('PATCH', appPath(id), app, {
        body: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.url === undefined ? {} : { url: patch.url }),
          // API spec 040: `null` unlinks, so only `undefined` leaves the link alone.
          ...(patch.engineSlug === undefined ? {} : { engineSlug: patch.engineSlug }),
        },
      }),
    remove: (id) => transport.send('DELETE', appPath(id)),
  }
}

/** An app's contents (spec 008, contract §2: `/api/apps/:id/contents`). */
export function httpAppContents(transport: Transport): AppContentsApi {
  return {
    list: (appId, langCode, options) => {
      const query = {
        ...(langCode === undefined ? {} : { lang: langCode }),
        // Git Issue 120: the proposed documents too.
        ...(options?.proposed === true ? { proposed: 'true' } : {}),
      }
      return transport.request('GET', contentsPath(appId), array(contentSummary), Object.keys(query).length ? { query } : {})
    },
    get: (appId, contentId, options) => {
      const query = {
        ...(options?.schemaRevision === undefined ? {} : { schemaRevision: String(options.schemaRevision) }),
        // Git Issue 120: the pending draft.
        ...(options?.draft === true ? { draft: 'true' } : {}),
      }
      return transport.request('GET', contentPath(appId, contentId), appContent, Object.keys(query).length ? { query } : {})
    },
    create: (appId, input) =>
      transport.request('POST', contentsPath(appId), appContent, {
        body: {
          name: input.name,
          langCode: input.langCode,
          data: input.data,
          ...(input.schemaRevision === undefined ? {} : { schemaRevision: input.schemaRevision }),
        },
      }),
    // Only the fields the patch sets: without `data` it is a rename (or a language change), creating no new document.
    update: (appId, contentId, patch) =>
      transport.request('PATCH', contentPath(appId, contentId), appContent, {
        body: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.langCode === undefined ? {} : { langCode: patch.langCode }),
          ...(patch.data === undefined ? {} : { data: patch.data }),
          ...(patch.schemaRevision === undefined ? {} : { schemaRevision: patch.schemaRevision }),
          ...(patch.basedOnVersionId === undefined ? {} : { basedOnVersionId: patch.basedOnVersionId }),
        },
      }),
    remove: (appId, contentId) => transport.send('DELETE', contentPath(appId, contentId)),
    versions: (appId, contentId) => transport.request('GET', `${contentPath(appId, contentId)}/versions`, array(contentVersionSummary)),
    version: (appId, contentId, versionId) =>
      transport.request('GET', `${contentPath(appId, contentId)}/versions/${encodeURIComponent(versionId)}`, contentVersion),
    prepare: (appId, contentId, input) =>
      transport.request('POST', `${contentPath(appId, contentId)}/versions/prepare`, preparedContentVersion, {
        body: { schemaRevision: input.schemaRevision, ...(input.fromVersionId === undefined ? {} : { fromVersionId: input.fromVersionId }) },
      }),
    resolve: (appId, contentId, input) =>
      transport.request('POST', `${contentPath(appId, contentId)}/resolve`, appContent, {
        body: input?.schemaRevision === undefined ? {} : { schemaRevision: input.schemaRevision },
      }),
    acceptDraft: (appId, contentId, versionId) =>
      transport.request('POST', `${contentPath(appId, contentId)}/versions/${encodeURIComponent(versionId)}/accept`, appContent),
    discardDraft: (appId, contentId, versionId) =>
      transport.request('POST', `${contentPath(appId, contentId)}/versions/${encodeURIComponent(versionId)}/discard`, contentVersionSummary),
    createLanguageVersion: (appId, contentId, input) =>
      transport.request('POST', `${contentPath(appId, contentId)}/language-version`, languageVersionResult, {
        body: {
          langCode: input.langCode,
          ...(input.name === undefined ? {} : { name: input.name }),
          ...(input.schemaRevision === undefined ? {} : { schemaRevision: input.schemaRevision }),
          ...(input.dryRun === undefined ? {} : { dryRun: input.dryRun }),
          ...(input.choices === undefined ? {} : { choices: input.choices }),
        },
      }),
  }
}
