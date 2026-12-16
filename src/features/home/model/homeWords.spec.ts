import type { HomeSummary } from '@/shared/api'
import { homeSummaryJson } from '@/test/contractFixtures'

import { attentionItems, checksCell, countCards, problemWords, publishWords, readinessRows } from './homeWords'

/** Justified cast: the fixture is checked against the contract's `HomeSummary` (`contractFixtures.spec.ts`). */
const FIXTURE = homeSummaryJson as HomeSummary

describe('countCards (Git Issue 111, US2)', () => {
  it('gives the four counts, each with a note and the page that holds them', () => {
    expect(countCards({ ...FIXTURE, languages: FIXTURE.languages.filter((l) => l.library !== null) })).toEqual([
      { label: 'Languages', value: 4, note: '2 active · 1 in setup · 1 retired', to: '/languages' },
      { label: 'Library items missing audio', value: 41, note: 'Across the languages in setup or active', to: '/library' },
      { label: 'UI text not yet approved', value: 7, note: 'Strings missing, in draft or out of date', to: '/ui-text?tab=audit' },
      { label: "Apps that can't be published", value: 1, note: 'Switched on in an active language, with a problem', to: '/publish' },
    ])
  })

  it('says which languages the missing-audio count leaves out, when their library could not be read', () => {
    const [, audio] = countCards(FIXTURE)
    expect(audio?.note).toBe("Hausa not counted: its library couldn't be read")
    const two = countCards({ ...FIXTURE, languages: FIXTURE.languages.map((l) => ({ ...l, library: null })) })
    expect(two[1]?.note).toBe("English and Hausa not counted: their library couldn't be read")
  })
})

describe('attentionItems (Git Issue 111, US1)', () => {
  it('lists the publish item, then each app, each check and each UI text gap, each with its own link', () => {
    expect(attentionItems(FIXTURE)).toEqual([
      {
        key: 'publish',
        tag: 'Publish',
        tone: 'blue',
        title: 'Changes are waiting to be published',
        lines: ['1 language changed since revision 41.'],
        link: { to: '/publish', text: 'Go to Publish', name: 'Go to Publish: the waiting changes' },
      },
      {
        key: 'app:story-reader:the-cat::ha',
        tag: 'App problem',
        tone: 'red',
        title: "The Cat can't be published in Hausa",
        lines: ['Its book "the-cat" has no uploaded ZIP.', 'Its language pack v3 has no icon.'],
        link: { to: '/languages/ha', text: "Fix on the language's page", name: "Fix on the language's page: The Cat in Hausa" },
      },
      {
        key: 'check:feed-the-monster::sw',
        tag: 'Library check',
        tone: 'amber',
        title: 'Feed The Monster in sw: the library is short',
        lines: ["The language's library doesn't have enough of what this game needs."],
        link: {
          to: '/inventory/requirements/language-assets?language=sw',
          text: 'See the library check',
          name: 'See the library check: Feed The Monster in sw',
        },
      },
      {
        key: 'check:sight-words::ha',
        tag: 'Library check',
        tone: 'amber',
        title: "Sight Words in Hausa: the library check couldn't run",
        lines: ['The library check of this language could not run; the error is in the server log.'],
        link: {
          to: '/inventory/requirements/language-assets?language=ha',
          text: 'See the library check',
          name: 'See the library check: Sight Words in Hausa',
        },
      },
      {
        key: 'ui-text:ha',
        tag: 'UI text',
        tone: 'amber',
        title: 'Hausa: UI text needs translating',
        lines: ['5 strings missing and 2 out of date.'],
        link: { to: '/ui-text?tab=audit', text: 'Open the UI text audit', name: 'Open the UI text audit: Hausa' },
      },
    ])
  })

  it('leaves out the publish item when there is nothing to publish, or no preview', () => {
    const pending = FIXTURE.publish.pending
    if (!pending) throw new Error('the fixture has a preview')
    const none = { ...FIXTURE, publish: { ...FIXTURE.publish, pending: { ...pending, anythingToPublish: false, changes: [] } } }
    expect(attentionItems(none).map((i) => i.key)).not.toContain('publish')
    const unavailable = { ...FIXTURE, publish: { ...FIXTURE.publish, pending: null, pendingError: { code: 'X', message: 'Boom' } } }
    expect(attentionItems(unavailable).map((i) => i.key)).not.toContain('publish')
  })

  it('adds the app id to the link names of two apps with the same title in one language', () => {
    const [app] = FIXTURE.attention.appProblems
    if (!app) throw new Error('the fixture has an app problem')
    const twin = { ...app, appId: 'story-reader:the-cat-2::ha' }
    const check = { langCode: 'ha', title: 'Sight Words', status: 'blocking', message: null } as const
    const summary: HomeSummary = {
      ...FIXTURE,
      attention: {
        appProblems: [app, twin],
        shortChecks: [
          { ...check, appId: 'sight-words::ha' },
          { ...check, appId: 'sight-words-2::ha' },
        ],
        uiText: [],
      },
    }
    const names = attentionItems(summary).map((i) => i.link.name)
    expect(names).toEqual([
      'Go to Publish: the waiting changes',
      "Fix on the language's page: The Cat in Hausa (story-reader:the-cat::ha)",
      "Fix on the language's page: The Cat in Hausa (story-reader:the-cat-2::ha)",
      'See the library check: Sight Words in Hausa (sight-words::ha)',
      'See the library check: Sight Words in Hausa (sight-words-2::ha)',
    ])
    expect(new Set(names).size).toBe(names.length)
  })

  it('leaves out the waiting publish while a publish is running, which the Publish card says', () => {
    const running = { ...FIXTURE, publish: { ...FIXTURE.publish, running: { number: 42, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z' } } }
    expect(attentionItems(running).map((i) => i.key)).not.toContain('publish')
    expect(attentionItems(running)).toHaveLength(attentionItems(FIXTURE).length - 1)
  })

  it('words the publish item for a first publish and for several kinds of change', () => {
    const pending = FIXTURE.publish.pending
    if (!pending) throw new Error('the fixture has a preview')
    const first = {
      ...FIXTURE,
      publish: {
        ...FIXTURE.publish,
        pending: {
          ...pending,
          comparedTo: null,
          changes: [
            { langCode: 'en', change: 'added', reason: null, apps: 3 },
            { langCode: 'sw', change: 'added', reason: null, apps: 1 },
            { langCode: 'ha', change: 'dropped', reason: 'not-active', apps: 0 },
          ],
        },
      },
    } satisfies HomeSummary
    expect(attentionItems(first)[0]?.lines).toEqual(['2 languages added and 1 dropped; nothing is live yet.'])
  })

  it('words UI text gaps with only what is there, and a check with no reason', () => {
    const summary: HomeSummary = {
      ...FIXTURE,
      attention: {
        appProblems: [],
        shortChecks: [{ langCode: 'ha', appId: 'x::ha', title: 'X', status: 'check-failed', message: null }],
        uiText: [
          { langCode: 'ha', displayName: 'Hausa', missing: 1, outOfDate: 0 },
          { langCode: 'sw', displayName: 'Swahili', missing: 0, outOfDate: 3 },
        ],
      },
    }
    expect(attentionItems(summary).map((i) => i.lines)).toEqual([
      ['1 language changed since revision 41.'],
      ["The check couldn't run."],
      ['1 string missing.'],
      ['3 strings out of date.'],
    ])
  })

  it('says nothing needs attention with an empty list', () => {
    const pending = FIXTURE.publish.pending
    if (!pending) throw new Error('the fixture has a preview')
    expect(
      attentionItems({
        ...FIXTURE,
        attention: { appProblems: [], shortChecks: [], uiText: [] },
        publish: { ...FIXTURE.publish, pending: { ...pending, anythingToPublish: false, changes: [] } },
      }),
    ).toEqual([])
  })
})

describe('problemWords (Git Issue 111, US1)', () => {
  it.each([
    [{ code: 'missing-runtime', missing: 'engine-pack' }, 'Its engine has no uploaded ZIP.'],
    [{ code: 'missing-runtime', missing: 'engine-record' }, 'Its engine is not set up in the CMS.'],
    [{ code: 'invalid-engine-settings', field: 'userType', reason: 'is not allowed' }, 'Its engine setting "userType" needs fixing: is not allowed.'],
    [{ code: 'missing-book-pack', bookSlug: 'b' }, 'Its book "b" has no uploaded ZIP.'],
    [{ code: 'missing-icon', pack: { id: 'p', kind: 'core', version: 2 } }, 'Its book pack v2 has no icon.'],
    [{ code: 'pack-not-ready', pack: { id: 'p', kind: 'engine', version: 4 } }, 'Its engine pack v4 is not ready yet.'],
    [{ code: 'other', unknownCode: 'future-thing' }, "It can't be published (future-thing)."],
  ] as const)('words %j', (problem, words) => {
    expect(problemWords(problem)).toBe(words)
  })
})

describe('publishWords (Git Issue 111, US3)', () => {
  const pending = FIXTURE.publish.pending
  if (!pending) throw new Error('the fixture has a preview')

  it('describes the live revision, a rollback, and what a publish now would do', () => {
    expect(publishWords(FIXTURE.publish)).toEqual({
      live: {
        title: 'Revision 41',
        rollback: 'A rollback to revision 39.',
        publishedAt: FIXTURE.publish.live?.publishedAt,
        by: 'editor@curiouslearning.org',
        size: '2 languages, 5 apps.',
      },
      running: null,
      next: { tone: 'info', lines: ['A publish now: 2 languages and 6 apps will be live.', '1 language changed since revision 41.'] },
    })
  })

  it('says what the live revision does not record, in words', () => {
    const live = { number: 3, publishedAt: null, publishedBy: 'a@b.org', rollbackOf: null, summary: null }
    expect(publishWords({ ...FIXTURE.publish, live }).live).toEqual({
      title: 'Revision 3',
      rollback: null,
      publishedAt: null,
      by: 'a@b.org',
      size: "Its languages and apps weren't recorded.",
    })
  })

  it('says nothing is live before the first publish, and words a running publish', () => {
    const words = publishWords({
      ...FIXTURE.publish,
      live: null,
      running: { number: 42, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z' },
    })
    expect(words.live).toBeNull()
    expect(words.running).toEqual({ text: 'Revision 42 is being published, started by a@b.org', startedAt: '2026-12-16T10:00:00.000Z' })
  })

  it('says when there is nothing to publish', () => {
    const none = { ...pending, anythingToPublish: false, changes: [] }
    expect(publishWords({ ...FIXTURE.publish, pending: none }).next).toEqual({
      tone: 'muted',
      lines: ['Nothing to publish: the live revision is up to date.'],
    })
    const empty = { ...none, summary: { languageCount: 0, appCount: 0 } }
    expect(publishWords({ ...FIXTURE.publish, pending: empty }).next).toEqual({
      tone: 'muted',
      lines: ['Nothing to publish: no language has an app to publish yet.'],
    })
  })

  it('says the preview is not available, with the reason', () => {
    const unavailable = { ...FIXTURE.publish, pending: null, pendingError: { code: 'V2_INVALID_FILE', message: 'A file is invalid' } }
    expect(publishWords(unavailable).next).toEqual({ tone: 'error', lines: ["The preview isn't available: A file is invalid."] })
    expect(publishWords({ ...unavailable, pendingError: null }).next).toEqual({ tone: 'error', lines: ["The preview isn't available."] })
  })
})

describe('readinessRows (Git Issue 111, US4)', () => {
  const [english, hausa] = FIXTURE.languages
  if (!english || !hausa) throw new Error('the fixture has two languages')

  it('gives each language its cells, in words where there is no number', () => {
    expect(readinessRows(FIXTURE.languages)).toEqual([
      {
        code: 'en',
        name: 'English',
        to: '/languages/en',
        status: { label: 'Active', tone: 'green' },
        items: '120',
        audio: { text: '100%', percent: 100 },
        uiText: { text: 'Source language', percent: null },
        apps: '3 of 3',
        checks: { text: '3 complete', tone: 'green' },
      },
      {
        code: 'ha',
        name: 'Hausa',
        to: '/languages/ha',
        status: { label: 'In setup', tone: 'amber' },
        items: "Couldn't be read",
        audio: { text: "Couldn't be read", percent: null },
        uiText: { text: '65%', percent: 65 },
        apps: '0 of 2',
        checks: { text: "Checks couldn't run", tone: 'amber' },
      },
    ])
  })

  it('rounds percentages down, so only a complete share reads 100%', () => {
    const [row] = readinessRows([
      { ...english, library: { items: 3, missingAudio: 1 }, uiText: { total: 3, approved: 2, draft: 1, missing: 0, outOfDate: 0 } },
    ])
    expect(row?.audio).toEqual({ text: '66%', percent: 66 })
    expect(row?.uiText).toEqual({ text: '66%', percent: 66 })
    const [almost] = readinessRows([{ ...english, library: { items: 1000, missingAudio: 1 } }])
    expect(almost?.audio.text).toBe('99%')
    // Floating point: 29 / 100 * 100 is 28.999…, which a floor after the division turns into 28 (review of PR #38).
    for (const part of [29, 57, 58]) {
      const [row2] = readinessRows([{ ...english, library: { items: 100, missingAudio: 100 - part } }])
      expect(row2?.audio).toEqual({ text: `${String(part)}%`, percent: part })
    }
  })

  it('says when there are no items, no strings, or the audit leaves a language out', () => {
    const [row] = readinessRows([
      { ...hausa, failed: [], library: { items: 0, missingAudio: 0 }, uiText: { total: 0, approved: 0, draft: 0, missing: 0, outOfDate: 0 } },
    ])
    expect([row?.items, row?.audio.text, row?.uiText.text]).toEqual(['No items', 'No items', 'No strings'])
    const [left] = readinessRows([{ ...hausa, code: 'fr', uiText: null }])
    expect(left?.uiText).toEqual({ text: 'Not in the audit', percent: null })
  })
})

describe('checksCell (Git Issue 111, US4)', () => {
  const none = { complete: 0, warnings: 0, blocking: 0, noRequirements: 0, checkFailed: 0 }
  it.each([
    [{ ...none, blocking: 1, checkFailed: 2, warnings: 1 }, [], { text: "1 short, 2 couldn't run, 1 with warnings", tone: 'amber' }],
    [{ ...none, warnings: 2, complete: 1 }, [], { text: '2 with warnings', tone: 'amber' }],
    [{ ...none, complete: 2, noRequirements: 1 }, [], { text: '2 complete, 1 with no requirements', tone: 'green' }],
    [{ ...none, noRequirements: 3 }, [], { text: 'No requirements set', tone: 'grey' }],
    [none, [], { text: 'No apps to check', tone: 'grey' }],
    [{ ...none, checkFailed: 2 }, ['checks'], { text: "Checks couldn't run", tone: 'amber' }],
  ] as const)('words %j (failed %j) as %j', (checks, failed, cell) => {
    expect(checksCell(checks, failed)).toEqual(cell)
  })
})
