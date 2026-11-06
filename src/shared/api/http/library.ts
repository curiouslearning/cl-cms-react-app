import type { LibraryApi } from '../CmsApi'
import { NotImplementedError } from '../errors'
import type { Transport } from './transport'

/** Temporary: every member rejects until T005 maps the library contract. */
export function httpLibrary(_transport: Transport, _baseUrl: string): LibraryApi {
  const stub = (name: string) => () => Promise.reject(new NotImplementedError(`library.${name}`))
  return {
    summary: stub('summary'),
    assets: stub('assets'),
    asset: stub('asset'),
    usages: stub('usages'),
    createSnapshot: stub('createSnapshot'),
    latestSnapshot: stub('latestSnapshot'),
    snapshot: stub('snapshot'),
    snapshots: stub('snapshots'),
  }
}
