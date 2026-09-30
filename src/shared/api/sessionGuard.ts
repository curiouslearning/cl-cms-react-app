import type { CmsApi } from './CmsApi'
import { SessionExpiredError } from './errors'

/** Wraps a namespace so any call that rejects with `SessionExpiredError` also calls `notify`. */
function guardNamespace<T extends object>(namespace: T, notify: () => void): T {
  return new Proxy(namespace, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver)
      if (typeof value !== 'function') return value
      return (...args: unknown[]): unknown => {
        const result: unknown = Reflect.apply(value, target, args)
        if (!(result instanceof Promise)) return result
        return result.catch((error: unknown) => {
          if (error instanceof SessionExpiredError) notify()
          throw error
        })
      }
    },
  })
}

/** Centralises session-expiry handling (research §R3): pages never catch `SessionExpiredError` themselves. */
export function withSessionGuard(api: CmsApi, notify: () => void): CmsApi {
  return {
    session: guardNamespace(api.session, notify),
    languages: guardNamespace(api.languages, notify),
    content: guardNamespace(api.content, notify),
    slugs: guardNamespace(api.slugs, notify),
    uploads: guardNamespace(api.uploads, notify),
    manifests: guardNamespace(api.manifests, notify),
    publish: guardNamespace(api.publish, notify),
    tokens: guardNamespace(api.tokens, notify),
    users: guardNamespace(api.users, notify),
  }
}
