import type { HomeApi } from '../CmsApi'
import { HOME_LANGUAGE_PARTS, LANGUAGE_STATUSES } from '../types'
import { array, boolean, nullable, number, object, oneOf, string } from './decode'
import { problem } from './languageApps'
import type { Transport } from './transport'

const count = { languageCount: number, appCount: number }

const summary = object({
  counts: object({
    languages: object({ draft: number, active: number, retired: number }),
    missingAudio: number,
    uiTextNotApproved: number,
    appsThatCannotPublish: number,
  }),
  attention: object({
    appProblems: array(object({ langCode: string, appId: string, title: string, problems: array(problem) })),
    shortChecks: array(
      object({ langCode: string, appId: string, title: string, status: oneOf(['blocking', 'check-failed']), message: nullable(string) }),
    ),
    uiText: array(object({ langCode: string, displayName: string, missing: number, outOfDate: number })),
  }),
  publish: object({
    live: nullable(
      object({ number, publishedAt: nullable(string), publishedBy: string, rollbackOf: nullable(number), summary: nullable(object(count)) }),
    ),
    running: nullable(object({ number, startedBy: string, startedAt: string })),
    pending: nullable(
      object({
        comparedTo: nullable(object({ number, rollbackOf: nullable(number) })),
        summary: object(count),
        anythingToPublish: boolean,
        changes: array(
          object({
            langCode: string,
            change: oneOf(['added', 'dropped', 'changed']),
            reason: nullable(oneOf(['not-active', 'no-visible-apps', 'deleted', 'manifest-in-development'])),
            apps: number,
          }),
        ),
      }),
    ),
    pendingError: nullable(object({ code: string, message: string })),
  }),
  languages: array(
    object({
      code: string,
      displayName: string,
      status: oneOf(LANGUAGE_STATUSES),
      library: nullable(object({ items: number, missingAudio: number })),
      uiText: nullable(object({ total: number, approved: number, draft: number, missing: number, outOfDate: number })),
      apps: object({ published: number, total: number }),
      checks: object({ complete: number, warnings: number, blocking: number, noRequirements: number, checkFailed: number }),
      failed: array(oneOf(HOME_LANGUAGE_PARTS)),
    }),
  ),
})

/** Git Issue 111 (R-51): the Home page's one read (cl-cms-express-api `GET /api/home/summary`). */
export function httpHome(transport: Transport): HomeApi {
  return { summary: () => transport.request('GET', '/api/home/summary', summary) }
}
