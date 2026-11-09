import type { StateMachinesApi } from '../CmsApi'
import { LANGUAGE_STATES_PATH } from '../types'
import { LANGUAGE_STATE_CONFIG } from './languageStatus'
import { notFound, type MockRuntime } from './runtime'

/** The state configs the mock serves: only the languages' (spec 017). */
export function mockStateMachines(rt: MockRuntime): StateMachinesApi {
  return {
    get: (path) =>
      rt.call('signed-in', () => {
        if (path !== LANGUAGE_STATES_PATH) throw notFound(`No state machine at "${path}"`)
        return LANGUAGE_STATE_CONFIG
      }),
  }
}
