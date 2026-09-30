import type { CmsApi } from '../CmsApi'
import { NotImplementedError } from '../errors'

export interface HttpApiOptions {
  /** Origin (and optional path) of the CMS server; `''` means same origin. */
  readonly baseUrl: string
}

const pending = (operation: string) => () => Promise.reject(new NotImplementedError(operation))

/**
 * The real HTTP client is being written separately (specs/001-cms-frontend/contracts/cms-api.md).
 * Replace these placeholders with calls to the server; no page or component needs to change.
 */
export function createHttpApi({ baseUrl }: HttpApiOptions): CmsApi {
  return {
    session: {
      getSession: pending('session.getSession'),
      signOut: pending('session.signOut'),
      signIn: { kind: 'redirect', url: `${baseUrl}/admin/auth/login` },
    },
    languages: {
      list: pending('languages.list'),
      listWithCounts: pending('languages.listWithCounts'),
      create: pending('languages.create'),
      update: pending('languages.update'),
      remove: pending('languages.remove'),
    },
    content: {
      inventory: pending('content.inventory'),
      engines: pending('content.engines'),
      setOrientation: pending('content.setOrientation'),
      updateNotes: pending('content.updateNotes'),
      promote: pending('content.promote'),
      previewDemote: pending('content.previewDemote'),
      demote: pending('content.demote'),
      iconUrl: (id) => `${baseUrl}/api/content/icon/${encodeURIComponent(id)}`,
      previewInfo: pending('content.previewInfo'),
    },
    slugs: {
      engines: pending('slugs.engines'),
      cores: pending('slugs.cores'),
      reserveEngine: pending('slugs.reserveEngine'),
      reserveCore: pending('slugs.reserveCore'),
    },
    uploads: {
      uploadEngine: pending('uploads.uploadEngine'),
      uploadCore: pending('uploads.uploadCore'),
      uploadLanguagePack: pending('uploads.uploadLanguagePack'),
    },
    manifests: {
      list: pending('manifests.list'),
      get: pending('manifests.get'),
      create: pending('manifests.create'),
      update: pending('manifests.update'),
      remove: pending('manifests.remove'),
      validate: pending('manifests.validate'),
      publicUrl: (id) => `${baseUrl}/api/manifests/${encodeURIComponent(id)}`,
    },
    publish: {
      status: pending('publish.status'),
      changes: pending('publish.changes'),
      rebuild: pending('publish.rebuild'),
      publish: pending('publish.publish'),
    },
    tokens: {
      listOwn: pending('tokens.listOwn'),
      listAll: pending('tokens.listAll'),
      create: pending('tokens.create'),
      removeOwn: pending('tokens.removeOwn'),
      removeAny: pending('tokens.removeAny'),
    },
    users: {
      list: pending('users.list'),
      add: pending('users.add'),
      update: pending('users.update'),
      remove: pending('users.remove'),
    },
  }
}
