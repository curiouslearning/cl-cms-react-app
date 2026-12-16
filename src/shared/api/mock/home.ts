import type { HomeApi } from '../CmsApi'
import {
  ASSET_TYPES,
  type HomeAppProblem,
  type HomeCheckCounts,
  type HomeLanguageReadiness,
  type HomeShortCheck,
  type HomeSummary,
  type LanguageAppCheckStatus,
} from '../types'
import type { MockDb } from './db'
import { buildLanguageApps } from './languageApps'
import { libraryCounts } from './library'
import type { MockRequirementLists } from './requirements'
import { liveOf, previewOf } from './revisions'
import type { MockRuntime } from './runtime'
import { uiTextAudit } from './uiTexts'

const byCode = (a: { readonly code: string }, b: { readonly code: string }) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0)

/** Which count a check status adds to. */
function countOf(status: LanguageAppCheckStatus): keyof HomeCheckCounts {
  switch (status) {
    case 'complete':
      return 'complete'
    case 'warnings':
      return 'warnings'
    case 'blocking':
      return 'blocking'
    case 'no-requirements':
      return 'noRequirements'
    case 'check-failed':
      return 'checkFailed'
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

/**
 * Git Issue 111: the Home page summary, built as the API's section 38 builds it, from the mock's languages, library,
 * UI text audit, language apps, the requirements lists' checks and revisions. The mock never fails a part, so `failed`
 * is always empty and the preview is always there.
 */
function summaryOf(db: MockDb, lists: MockRequirementLists): HomeSummary {
  const languages = [...db.languages].sort(byCode)
  const audit = uiTextAudit(db)
  const audited = new Map(audit.languages.map((l) => [l.languageCode, l]))
  const live = liveOf(db)
  const liveFiles = live ? (db.revisions.files[String(live.number)] ?? []) : []
  const appProblems: HomeAppProblem[] = []
  const shortChecks: HomeShortCheck[] = []
  const rows: HomeLanguageReadiness[] = []
  let missingAudio = 0

  for (const language of languages) {
    const apps = buildLanguageApps(db, language.code).apps
    if (language.status === 'active') {
      for (const app of apps) {
        if (app.state === 'on' && app.problems.length > 0) {
          appProblems.push({ langCode: language.code, appId: app.appId, title: app.title, problems: app.problems })
        }
      }
    }
    if (language.status === 'retired') continue
    const counts = libraryCounts(db, language.code)
    const library = {
      items: ASSET_TYPES.reduce((sum, type) => sum + counts[type].total, 0),
      missingAudio: ASSET_TYPES.reduce((sum, type) => sum + counts[type].missingAudio, 0),
    }
    missingAudio += library.missingAudio
    const checks: Record<keyof HomeCheckCounts, number> = { complete: 0, warnings: 0, blocking: 0, noRequirements: 0, checkFailed: 0 }
    // Mock only: these checks come from the requirements lists' app check, while the mock's Language assets page
    // (`requirements.languageAssets`) answers no app checks, so in mock mode Home can report a short check that
    // Language assets doesn't show. The API reads both from one place; the requirements mock is left as it is.
    for (const app of apps.filter((a) => a.visible)) {
      const check = lists.appCheck({ engineSlug: app.engineSlug, coreSlug: app.bookSlug }, language.code, app)
      checks[countOf(check.status)] += 1
      if (check.status === 'blocking' || check.status === 'check-failed') {
        shortChecks.push({ langCode: language.code, appId: app.appId, title: app.title, status: check.status, message: check.message })
      }
    }
    const ui = audited.get(language.code)
    rows.push({
      code: language.code,
      displayName: language.displayName,
      status: language.status,
      library,
      uiText: ui ? { total: audit.total, ...ui.counts } : null,
      apps: { published: liveFiles.filter((f) => f.langCode === language.code).length, total: apps.filter((a) => a.state !== 'removed').length },
      checks,
      failed: [],
    })
  }

  const preview = previewOf(db)
  return {
    counts: {
      languages: {
        draft: languages.filter((l) => l.status === 'draft').length,
        active: languages.filter((l) => l.status === 'active').length,
        retired: languages.filter((l) => l.status === 'retired').length,
      },
      missingAudio,
      uiTextNotApproved: audit.languages.reduce((sum, l) => sum + l.counts.missing + l.counts.draft + l.counts.outOfDate, 0),
      appsThatCannotPublish: appProblems.length,
    },
    attention: {
      appProblems,
      shortChecks,
      uiText: audit.languages
        .filter((l) => l.counts.missing + l.counts.outOfDate > 0)
        .map((l) => ({ langCode: l.languageCode, displayName: l.displayName, missing: l.counts.missing, outOfDate: l.counts.outOfDate })),
    },
    publish: {
      live: live && {
        number: live.number,
        publishedAt: live.finishedAt,
        publishedBy: live.startedBy,
        rollbackOf: live.rollbackOf,
        summary: live.summary,
      },
      running: db.revisions.running && {
        number: db.revisions.running.number,
        startedBy: db.revisions.running.startedBy,
        startedAt: db.revisions.running.startedAt,
      },
      pending: {
        comparedTo: preview.comparedTo,
        summary: preview.summary,
        anythingToPublish: preview.anythingToPublish,
        changes: preview.changes.map((c) => ({ langCode: c.langCode, change: c.change, reason: c.reason, apps: c.apps.length })),
      },
      pendingError: null,
    },
    languages: rows,
  }
}

/** Git Issue 111 (R-51): `GET /api/home/summary`, in memory, for every signed-in role. */
export function mockHome(rt: MockRuntime, lists: MockRequirementLists): HomeApi {
  return { summary: () => rt.call('signed-in', () => summaryOf(rt.db, lists)) }
}
