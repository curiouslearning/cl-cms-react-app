import type { UsersApi } from '../CmsApi'
import { array } from './decode'
import { allowedUser } from './dto'
import type { Transport } from './transport'

const path = (email: string) => `/api/users/${encodeURIComponent(email)}`

/** Who may sign in (contract: `/api/users`, admin and session only). */
export function httpUsers(transport: Transport): UsersApi {
  return {
    // Every user, active and deactivated (Git Issue 117).
    list: () => transport.request('GET', '/api/users?status=all', array(allowedUser)),
    add: (input) =>
      transport.send('POST', '/api/users', {
        body: {
          email: input.email,
          note: input.note,
          role: input.role,
          ...(input.reviewLanguages === undefined ? {} : { reviewLanguages: input.reviewLanguages }),
        },
      }),
    update: (email, patch) =>
      transport.request('PATCH', path(email), allowedUser, {
        body: {
          ...(patch.role === undefined ? {} : { role: patch.role }),
          ...(patch.reviewLanguages === undefined ? {} : { reviewLanguages: patch.reviewLanguages }),
          ...(patch.expectedRole === undefined ? {} : { expectedRole: patch.expectedRole }),
          ...(patch.expectedReviewLanguages === undefined ? {} : { expectedReviewLanguages: patch.expectedReviewLanguages }),
        },
      }),
    remove: (email) => transport.send('DELETE', path(email)),
  }
}
