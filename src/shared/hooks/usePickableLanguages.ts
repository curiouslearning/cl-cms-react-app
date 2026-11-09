import { LANGUAGE_STATES_PATH, LANGUAGE_STATUSES, type CmsApi, type Language, type LanguageStatus } from '@/shared/api'
import { pickableValues } from '@/shared/lib/stateConfig'

import { loadStateMachine } from './useStateMachine'

const isLanguageStatus = (value: string): value is LanguageStatus => LANGUAGE_STATUSES.some((s) => s === value)

/**
 * The languages a picker offers: those in the states the API's config marks `pickable` (retired ones are hidden). The one
 * place that decides this, so no picker filters or hardcodes statuses itself (spec 017, FR-011). Usable inside a page's
 * own loader; the config is loaded once per session.
 */
export async function loadPickableLanguages(api: CmsApi): Promise<Language[]> {
  let config
  try {
    config = await loadStateMachine(api, LANGUAGE_STATES_PATH)
  } catch {
    // Without the config the pickers keep working on every language (a retired one may show until the config loads).
    return api.languages.list()
  }
  const status = pickableValues(config).filter(isLanguageStatus)
  // No state is pickable: nothing to offer, and an empty filter would mean "all".
  return status.length === 0 ? [] : api.languages.list({ status })
}
