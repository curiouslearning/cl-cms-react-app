import type { CmsApi } from './CmsApi'
import { SessionExpiredError } from './errors'

/**
 * Which session API calls belong to. It changes whenever a session starts or ends (spec 005, T012): a call that
 * answers 401 only ends the session it was made in, so a slow request from the previous person can't sign out the
 * next one.
 */
export interface SessionGeneration {
  current(): number
}

/** Wraps a namespace so any call that rejects with `SessionExpiredError` reports the generation it was made in. */
function guardNamespace<T extends object>(namespace: T, generation: SessionGeneration, notify: (madeIn: number) => void): T {
  return new Proxy(namespace, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver)
      if (typeof value !== 'function') return value
      return (...args: unknown[]): unknown => {
        const madeIn = generation.current()
        const result: unknown = Reflect.apply(value, target, args)
        if (!(result instanceof Promise)) return result
        return result.catch((error: unknown) => {
          if (error instanceof SessionExpiredError) notify(madeIn)
          throw error
        })
      }
    },
  })
}

/** Centralises session-expiry handling (research §R3): pages never catch `SessionExpiredError` themselves. */
export function withSessionGuard(api: CmsApi, generation: SessionGeneration, notify: (madeIn: number) => void): CmsApi {
  return {
    session: guardNamespace(api.session, generation, notify),
    languages: guardNamespace(api.languages, generation, notify),
    stateMachines: guardNamespace(api.stateMachines, generation, notify),
    content: guardNamespace(api.content, generation, notify),
    slugs: guardNamespace(api.slugs, generation, notify),
    uploads: guardNamespace(api.uploads, generation, notify),
    tokens: guardNamespace(api.tokens, generation, notify),
    users: guardNamespace(api.users, generation, notify),
    graphemes: guardNamespace(api.graphemes, generation, notify),
    phonemes: guardNamespace(api.phonemes, generation, notify),
    words: guardNamespace(api.words, generation, notify),
    syllables: guardNamespace(api.syllables, generation, notify),
    sentences: guardNamespace(api.sentences, generation, notify),
    uiTexts: guardNamespace(api.uiTexts, generation, notify),
    library: guardNamespace(api.library, generation, notify),
    apps: guardNamespace(api.apps, generation, notify),
    schemas: guardNamespace(api.schemas, generation, notify),
    appContents: guardNamespace(api.appContents, generation, notify),
    requirements: guardNamespace(api.requirements, generation, notify),
    revisions: guardNamespace(api.revisions, generation, notify),
    languageApps: guardNamespace(api.languageApps, generation, notify),
    activityLibrary: guardNamespace(api.activityLibrary, generation, notify),
    home: guardNamespace(api.home, generation, notify),
    gameManifests: guardNamespace(api.gameManifests, generation, notify),
    groups: guardNamespace(api.groups, generation, notify),
    reviewAssignments: guardNamespace(api.reviewAssignments, generation, notify),
    auditLog: guardNamespace(api.auditLog, generation, notify),
    review: guardNamespace(api.review, generation, notify),
  }
}
