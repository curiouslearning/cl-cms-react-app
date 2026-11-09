import { useApi, type CmsApi, type StateMachineConfig } from '@/shared/api'

import { useAsync, type AsyncResult } from './useAsync'

/** One load per API instance and path for the whole session; a failed load is dropped so a retry asks again. */
const loads = new WeakMap<CmsApi, Map<string, Promise<StateMachineConfig>>>()

export function loadStateMachine(api: CmsApi, path: string): Promise<StateMachineConfig> {
  let byPath = loads.get(api)
  if (!byPath) {
    byPath = new Map()
    loads.set(api, byPath)
  }
  const cached = byPath.get(path)
  if (cached) return cached
  const pending = api.stateMachines.get(path)
  byPath.set(path, pending)
  pending.catch(() => {
    if (byPath.get(path) === pending) byPath.delete(path)
  })
  return pending
}

/**
 * The state config of a model (its `/_states` path, e.g. `LANGUAGE_STATES_PATH`): labels, pickable states and
 * transitions with their confirm text. Generic, so any model with a state machine can reuse it.
 */
export function useStateMachine(path: string): AsyncResult<StateMachineConfig> {
  const api = useApi()
  return useAsync(() => loadStateMachine(api, path), [api, path])
}
