import type { SchemasApi } from '../CmsApi'
import { ApiError } from '../errors'
import { array } from './decode'
import { activationReadiness, checkResult, importResult, schemaActivation, schemaProposal, schemaVersion, schemaVersionSummary } from './schemaDto'
import type { Transport } from './transport'

const schemaPath = (appId: string) => `/api/apps/${encodeURIComponent(appId)}/schema`
const versionsPath = (appId: string) => `${schemaPath(appId)}/versions`

/** An app's schema versions (spec 013, contract v5 §8.1). */
export function httpSchemas(transport: Transport): SchemasApi {
  return {
    active: (appId) => transport.request('GET', schemaPath(appId), schemaVersion),
    versions: (appId) => transport.request('GET', versionsPath(appId), array(schemaVersionSummary)),
    version: (appId, revision) => transport.request('GET', `${versionsPath(appId)}/${String(revision)}`, schemaVersion),
    // 201 (saved) and 200 (unchanged: the latest version) decode alike.
    save: (appId, input) =>
      transport.request('POST', versionsPath(appId), schemaVersion, {
        body: {
          definition: input.definition,
          baseRevision: input.baseRevision,
          ...(input.importedFrom === undefined ? {} : { importedFrom: input.importedFrom }),
        },
      }),
    check: (appId, definition) => transport.request('POST', `${schemaPath(appId)}/check`, checkResult, { body: { definition } }),
    importSchema: (appId, source) => transport.request('POST', `${schemaPath(appId)}/import`, importResult, { body: source }),
    activate: (appId, revision) => transport.request('POST', `${versionsPath(appId)}/${String(revision)}/activate`, schemaVersion),
    readiness: (appId, revision) => transport.request('GET', `${versionsPath(appId)}/${String(revision)}/readiness`, activationReadiness),
    activations: (appId) => transport.request('GET', `${schemaPath(appId)}/activations`, array(schemaActivation)),
    // Git Issue 119: 404 is "no proposal" (an unknown app answers it too; the page reads the app itself).
    proposal: (appId) =>
      transport.request('GET', `${schemaPath(appId)}/proposal`, schemaProposal).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }),
    dismissProposal: (appId, contentItemId) => transport.send('DELETE', `${schemaPath(appId)}/proposal?contentItemId=${encodeURIComponent(contentItemId)}`),
  }
}
