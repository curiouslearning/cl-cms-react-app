import type { StateMachinesApi } from '../CmsApi'
import { stateMachine } from './dto'
import type { Transport } from './transport'

/** State machine configs (contract: `GET /api/<model>/_states`, for example `/api/languages/_states`). */
export function httpStateMachines(transport: Transport): StateMachinesApi {
  return { get: (path) => transport.request('GET', path, stateMachine) }
}
