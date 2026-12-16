import { ASSET_TYPES, type RequirementRule } from '../types'
import { SessionExpiredError } from '../errors'
import { createMockApi } from './createMockApi'

const rule = (key: string, minCount: number): RequirementRule => ({
  key,
  label: `Rule ${key}`,
  assetType: 'word',
  filter: {},
  minCount,
  allMustPass: false,
  validations: [],
})

describe('mock home summary (Git Issue #111, API DEVSPEC section 38)', () => {
  it('counts the languages by status and lists every language that is not retired, in code order', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'contributor' })
    const summary = await api.home.summary()
    const all = controls.db.languages
    expect(summary.counts.languages).toEqual({
      draft: all.filter((l) => l.status === 'draft').length,
      active: all.filter((l) => l.status === 'active').length,
      retired: all.filter((l) => l.status === 'retired').length,
    })
    const codes = all.filter((l) => l.status !== 'retired').map((l) => l.code).sort()
    expect(summary.languages.map((l) => l.code)).toEqual(codes)
    expect(summary.languages.every((l) => l.failed.length === 0)).toBe(true)
  })

  it('gives each row its library counts and the missing audio total, as the library summary does', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const summary = await api.home.summary()
    let missing = 0
    for (const row of summary.languages) {
      const library = await api.library.summary(row.code)
      const items = ASSET_TYPES.reduce((sum, type) => sum + library.counts[type].total, 0)
      const missingAudio = ASSET_TYPES.reduce((sum, type) => sum + library.counts[type].missingAudio, 0)
      expect(row.library).toEqual({ items, missingAudio })
      missing += missingAudio
    }
    expect(summary.counts.missingAudio).toBe(missing)
    expect(summary.languages.some((l) => (l.library?.items ?? 0) > 0)).toBe(true)
  })

  it('takes the UI text counts and gaps from the audit, with no row counts for English', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.uiTexts.create({ languageCode: 'en', uiKey: 'hello', text: 'Hello' })
    await api.uiTexts.create({ languageCode: 'en', uiKey: 'bye', text: 'Bye' })
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'hello', text: 'Habari' })
    const audit = await api.uiTexts.audit()
    const summary = await api.home.summary()
    expect(summary.languages.find((l) => l.code === 'en')?.uiText).toBeNull()
    const sw = audit.languages.find((l) => l.languageCode === 'sw')
    expect(summary.languages.find((l) => l.code === 'sw')?.uiText).toEqual({ total: 2, approved: 0, draft: 1, missing: 1, outOfDate: 0 })
    expect(sw?.counts).toEqual({ missing: 1, draft: 1, outOfDate: 0, approved: 0 })
    const notApproved = audit.languages.reduce((sum, l) => sum + l.counts.missing + l.counts.draft + l.counts.outOfDate, 0)
    expect(summary.counts.uiTextNotApproved).toBe(notApproved)
    // A draft alone waits for approval: only missing and out-of-date strings make a gap.
    expect(summary.attention.uiText).toEqual(
      audit.languages
        .filter((l) => l.counts.missing + l.counts.outOfDate > 0)
        .map((l) => ({ langCode: l.languageCode, displayName: l.displayName, missing: l.counts.missing, outOfDate: l.counts.outOfDate })),
    )
  })

  it('lists the apps switched on in an Active language that have problems, and counts them', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'contributor' })
    const summary = await api.home.summary()
    const expected = []
    for (const language of [...controls.db.languages].filter((l) => l.status === 'active').sort((a, b) => (a.code < b.code ? -1 : 1))) {
      const list = await api.languageApps.list(language.code)
      for (const app of list.apps) {
        if (app.state === 'on' && app.problems.length > 0) expected.push({ langCode: language.code, appId: app.appId, title: app.title, problems: app.problems })
      }
    }
    expect(summary.attention.appProblems).toEqual(expected)
    expect(summary.counts.appsThatCannotPublish).toBe(expected.length)
  })

  it('counts each language’s apps that are not removed, and its visible apps’ checks; a short check is listed', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const before = await api.home.summary()
    for (const row of before.languages) {
      const list = await api.languageApps.list(row.code)
      expect(row.apps.total).toBe(list.apps.filter((a) => a.state !== 'removed').length)
      const visible = list.apps.filter((a) => a.visible).length
      expect(row.checks).toEqual({ complete: 0, warnings: 0, blocking: 0, noRequirements: visible, checkFailed: 0 })
    }
    expect(before.attention.shortChecks).toEqual([])

    await api.requirements.save({ engineSlug: 'feed-the-monster', coreSlug: null }, { note: 'first', rules: [rule('a', 2)], baseRevision: null })
    const after = await api.home.summary()
    const en = after.languages.find((l) => l.code === 'en')
    expect(en?.checks.blocking).toBeGreaterThan(0)
    expect(after.attention.shortChecks).toContainEqual({ langCode: 'en', appId: 'feed-the-monster::en', title: 'Feed The Monster', status: 'blocking', message: null })
  })

  it('answers nothing live before the first publish', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    controls.db.revisions.list = []
    const summary = await api.home.summary()
    expect(summary.publish.live).toBeNull()
    expect(summary.publish.running).toBeNull()
    expect(summary.publish.pending?.comparedTo).toBeNull()
  })

  it('answers the live revision, a running publish and the preview, and the apps published per language', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const first = await api.home.summary()
    const { live } = await api.revisions.live()
    expect(first.publish.live).toEqual(
      live && { number: live.number, publishedAt: live.finishedAt, publishedBy: live.startedBy, rollbackOf: live.rollbackOf, summary: live.summary },
    )
    expect(first.publish.pendingError).toBeNull()
    const preview = await api.revisions.preview()
    expect(first.publish.pending).toEqual({
      comparedTo: preview.comparedTo,
      summary: preview.summary,
      anythingToPublish: preview.anythingToPublish,
      changes: preview.changes.map((c) => ({ langCode: c.langCode, change: c.change, reason: c.reason, apps: c.apps.length })),
    })

    const published = await api.revisions.publish()
    controls.db.revisions.running = { number: 9, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z', releasesAt: '2026-12-16T10:10:00.000Z' }
    const after = await api.home.summary()
    expect(after.publish.live).toEqual({
      number: published.number,
      publishedAt: published.finishedAt,
      publishedBy: published.startedBy,
      rollbackOf: null,
      summary: published.summary,
    })
    expect(after.publish.running).toEqual({ number: 9, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z' })
    expect(after.publish.pending?.anythingToPublish).toBe(false)
    const files = controls.db.revisions.files[String(published.number)] ?? []
    for (const row of after.languages) expect(row.apps.published).toBe(files.filter((f) => f.langCode === row.code).length)
    expect(after.languages.some((l) => l.apps.published > 0)).toBe(true)
  })

  it('needs a session', async () => {
    const { api } = createMockApi()
    await expect(api.home.summary()).rejects.toBeInstanceOf(SessionExpiredError)
  })
})
