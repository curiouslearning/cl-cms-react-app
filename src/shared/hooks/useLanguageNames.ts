import { useApi, type CmsApi } from '@/shared/api'

import { useAsync, type AsyncResult } from './useAsync'

/** The names of every language, retired ones included, kept for the session per API instance. */
const loads = new WeakMap<CmsApi, Promise<ReadonlyMap<string, string>>>()

/**
 * Display names by language code from the UNFILTERED list, so a retired language still shows its real name wherever a
 * record refers to it (pickers offer only pickable languages; names are a different question). A failed load is not
 * kept. `forgetLanguageNames` drops the cache after languages were added, renamed or deleted.
 */
export function loadLanguageNames(api: CmsApi): Promise<ReadonlyMap<string, string>> {
  const cached = loads.get(api)
  if (cached) return cached
  const pending = api.languages.list().then((list) => new Map(list.map((l) => [l.code, l.displayName] as const)))
  loads.set(api, pending)
  pending.catch(() => {
    if (loads.get(api) === pending) loads.delete(api)
  })
  return pending
}

export function forgetLanguageNames(api: CmsApi): void {
  loads.delete(api)
}

export function useLanguageNames(): AsyncResult<ReadonlyMap<string, string>> {
  const api = useApi()
  return useAsync(() => loadLanguageNames(api), [api])
}

/** The language's name, or its code when the name is not known. */
export function languageNameOf(names: ReadonlyMap<string, string> | null, code: string): string {
  return names?.get(code) ?? code
}
