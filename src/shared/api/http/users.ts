import type { UsersApi } from '../CmsApi'
import { array } from './decode'
import { allowedUser } from './dto'
import type { Transport } from './transport'

const path = (email: string) => `/api/users/${encodeURIComponent(email)}`

/** Who may sign in (contract: `/api/users`, admin and session only). */
export function httpUsers(transport: Transport): UsersApi {
  return {
    list: () => transport.request('GET', '/api/users', array(allowedUser)),
    add: (input) =>
      transport.send('POST', '/api/users', { body: { email: input.email, note: input.note, role: input.role } }),
    update: (email, patch) =>
      transport.request('PATCH', path(email), allowedUser, {
        body: {
          ...(patch.role === undefined ? {} : { role: patch.role }),
          // `null` clears it, as the contract allows.
        },
      }),
    remove: (email) => transport.send('DELETE', path(email)),
  }
}
