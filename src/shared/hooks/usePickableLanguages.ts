import { LANGUAGE_STATES_PATH, LANGUAGE_STATUSES, useApi, type CmsApi, type Language, type LanguageStatus } from '@/shared/api'
import { pickableValues } from '@/shared/lib/stateConfig'

import { useAsync, type AsyncResult } from './useAsync'
import { loadStateMachine } from './useStateMachine'

const isLanguageStatus = (value: string): value is LanguageStatus => LANGUAGE_STATUSES.some((s) => s === value)

/**
 * The languages a picker offers: those in the states the API's config marks `pickable` (retired ones are hidden). The one
 * place that decides this, so no picker filters or hardcodes statuses itself (spec 017, FR-011). Usable inside a page's
 * own loader; the config is loaded once per session.
 */
export async function loadPickableLanguages(api: CmsApi): Promise<Language[]> {
  const config = await loadStateMachine(api, LANGUAGE_STATES_PATH)
  return api.languages.list({ status: pickableValues(config).filter(isLanguageStatus) })
}

export function usePickableLanguages(): AsyncResult<Language[]> {
  const api = useApi()
  return useAsync(() => loadPickableLanguages(api), [api])
}
