import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type HomeSummary, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { homeSummaryJson } from '@/test/contractFixtures'
import { renderSection } from '@/test/renderSection'

import { HomePage } from './HomePage'

const routes = [{ path: '/', element: <HomePage /> }]

/**
 * The contract fixture, typed: a failed part, English without UI text counts, a rollback live and a pending change.
 * Justified cast: the fixture is checked against the contract's `HomeSummary` (`contractFixtures.spec.ts`) and decodes
 * to this type (`http/home.spec.ts`); its literals are only widened to `string` by inference.
 */
const FIXTURE = homeSummaryJson as HomeSummary

/** Renders Home against the mock, or against a staged summary. */
function render({ role = 'contributor', summary }: { readonly role?: Role; readonly summary?: HomeSummary } = {}) {
  const mock = createMockApi({ signedInAs: role })
  const staged = summary ? { ...mock, api: { ...mock.api, home: { summary: () => Promise.resolve(summary) } } } : mock
  return renderSection(routes, { url: '/', role, mock: staged })
}

async function loaded() {
  await screen.findByRole('heading', { level: 1, name: 'Home' })
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
}

describe('HomePage: the page (Git Issue 111, US5)', () => {
  it('shows its heading, what it is for, and links to Upload content and Publish for every role', async () => {
    for (const role of ['contributor', 'user', 'admin'] as const) {
      const view = render({ role })
      await loaded()
      expect(screen.getByText('What needs attention across the language library, games and the next publish.')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Upload content' })).toHaveAttribute('href', '/upload')
      expect(screen.getByRole('link', { name: 'Go to Publish' })).toHaveAttribute('href', '/publish')
      // Read only: nothing on the page is a button that changes data.
      expect(screen.queryAllByRole('button')).toEqual([])
      view.unmount()
    }
  })

  it('shows the loading state while the summary loads', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let release: (value: HomeSummary) => void = () => undefined
    const pending = new Promise<HomeSummary>((resolve) => {
      release = resolve
    })
    renderSection(routes, { url: '/', role: 'user', mock: { ...mock, api: { ...mock.api, home: { summary: () => pending } } } })
    expect(await screen.findByText('Loading…')).toBeInTheDocument()
    release(FIXTURE)
    await loaded()
  })

  it('shows the reason with "Try again" when the summary fails, and loads it on "Try again"', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let calls = 0
    const summary = () => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('Server unavailable', 500)) : mock.api.home.summary()
    }
    renderSection(routes, { url: '/', role: 'user', mock: { ...mock, api: { ...mock.api, home: { summary } } } })
    expect(await screen.findByText("Couldn't load the home page: Server unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the home page' }))
    await waitFor(() => expect(screen.queryByText(/Couldn't load the home page/)).not.toBeInTheDocument())
    expect(calls).toBe(2)
  })

  it('says there are no languages yet, with a link to Languages, instead of empty parts', async () => {
    const summary: HomeSummary = {
      ...FIXTURE,
      counts: { ...FIXTURE.counts, languages: { draft: 0, active: 0, retired: 0 } },
      attention: { appProblems: [], shortChecks: [], uiText: [] },
      languages: [],
    }
    const { container } = render({ summary })
    await loaded()
    const empty = screen.getByText(/There are no languages yet/)
    expect(within(empty).getByRole('link', { name: 'Languages' })).toHaveAttribute('href', '/languages')
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('has no accessibility violations once loaded', async () => {
    const { container } = render()
    await loaded()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('HomePage: the four counts (Git Issue 111, US2)', () => {
  it('shows each count with its note, linked to the page that holds it', async () => {
    render({ summary: FIXTURE })
    await loaded()
    const counts = within(screen.getByRole('list', { name: 'Counts' }))
    const items = counts.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Languages42 active · 1 in setup · 1 retired',
      "Library items missing audio41Hausa not counted: its library couldn't be read",
      'UI text not yet approved7Strings missing, in draft or out of date',
      "Apps that can't be published1Switched on in an active language, with a problem",
    ])
    expect(counts.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Languages', '/languages'],
      ['Library items missing audio', '/library'],
      ['UI text not yet approved', '/ui-text?tab=audit'],
      ["Apps that can't be published", '/publish'],
    ])
    // The number and its note describe the link, so a screen reader announces the count with it.
    expect(counts.getByRole('link', { name: 'Languages' })).toHaveAccessibleDescription('4 2 active · 1 in setup · 1 retired')
    expect(counts.getByRole('link', { name: "Apps that can't be published" })).toHaveAccessibleDescription(
      '1 Switched on in an active language, with a problem',
    )
  })
})

describe('HomePage: what needs attention (Git Issue 111, US1)', () => {
  const attention = () => within(screen.getByRole('region', { name: 'Needs attention' }))

  it('lists each item with its tag, title, words and a link of its own to the page that fixes it', async () => {
    render({ summary: FIXTURE })
    await loaded()
    const items = attention().getAllByRole('listitem')
    expect(items).toHaveLength(5)
    expect(items[1]).toHaveTextContent("App problemThe Cat can't be published in Hausa")
    expect(items[1]).toHaveTextContent('Its book "the-cat" has no uploaded ZIP.')
    const links = attention().getAllByRole('link')
    expect(links.map((a) => [a.getAttribute('aria-label') ?? a.textContent, a.getAttribute('href')])).toEqual([
      ['Go to Publish: the waiting changes', '/publish'],
      ["Fix on the language's page: The Cat in Hausa", '/languages/ha'],
      ['See the library check: Feed The Monster in sw', '/inventory/requirements/language-assets?language=sw'],
      ['See the library check: Sight Words in Hausa', '/inventory/requirements/language-assets?language=ha'],
      ['Open the UI text audit: Hausa', '/ui-text?tab=audit'],
    ])
    // Every link has a name of its own (FR-004).
    const names = links.map((a) => a.getAttribute('aria-label'))
    expect(new Set(names).size).toBe(names.length)
  })

  it('says so when nothing needs attention', async () => {
    const pending = FIXTURE.publish.pending
    if (!pending) throw new Error('the fixture has a preview')
    render({
      summary: {
        ...FIXTURE,
        attention: { appProblems: [], shortChecks: [], uiText: [] },
        publish: { ...FIXTURE.publish, pending: { ...pending, anythingToPublish: false, changes: [] } },
      },
    })
    await loaded()
    expect(attention().getByText('Nothing needs attention right now.')).toBeInTheDocument()
    expect(attention().queryByRole('list')).not.toBeInTheDocument()
  })
})

describe('HomePage: the next publish (Git Issue 111, US3)', () => {
  const card = () => within(screen.getByRole('region', { name: 'Publish' }))

  it('shows the live revision, the next publish and a link to the preview', async () => {
    render({ summary: FIXTURE })
    await loaded()
    expect(card().getByText('Revision 41')).toBeInTheDocument()
    expect(card().getByText('A rollback to revision 39.')).toBeInTheDocument()
    expect(card().getByText(/by editor@curiouslearning\.org/)).toBeInTheDocument()
    expect(card().getByText('2 languages, 5 apps.')).toBeInTheDocument()
    expect(card().getByText('A publish now: 2 languages and 6 apps will be live.')).toBeInTheDocument()
    expect(card().getByRole('link', { name: 'See the preview' })).toHaveAttribute('href', '/publish')
  })

  it('says nothing is live, a publish is running, and the preview is unavailable, with the rest of the page shown', async () => {
    render({
      summary: {
        ...FIXTURE,
        publish: {
          live: null,
          running: { number: 42, startedBy: 'a@b.org', startedAt: '2026-12-16T10:00:00.000Z' },
          pending: null,
          pendingError: { code: 'V2_INVALID_FILE', message: 'A file is invalid' },
        },
      },
    })
    await loaded()
    expect(card().getByText('Nothing is live yet: no revision has been published.')).toBeInTheDocument()
    expect(card().getByText(/Revision 42 is being published, started by a@b\.org/)).toBeInTheDocument()
    expect(card().getByText("The preview isn't available: A file is invalid.")).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Needs attention' })).toBeInTheDocument()
  })
})

describe('HomePage: language readiness (Git Issue 111, US4)', () => {
  const table = () => within(screen.getByRole('region', { name: 'Language readiness' }))

  it('shows one row per language, with its link, status and cells in words', async () => {
    render({ summary: FIXTURE })
    await loaded()
    expect(table().getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Language',
      'Status',
      'Library items',
      'Audio linked',
      'UI text approved',
      'Apps published',
      'Library checks',
    ])
    const rows = table().getAllByRole('row').slice(1)
    // The language names its row: a row header, so each cell is announced with it.
    expect(rows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual(['Englishen', 'Hausaha'])
    expect(rows.map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([
      ['Active', '120', '100%', 'Source language', '3 of 3', '3 complete'],
      ['In setup', "Couldn't be read", "Couldn't be read", '65%', '0 of 2', "Checks couldn't run"],
    ])
    expect(table().getByRole('link', { name: 'Hausa' })).toHaveAttribute('href', '/languages/ha')
    expect(table().getByRole('link', { name: 'All languages' })).toHaveAttribute('href', '/languages')
  })

  it('keeps a language code on one line, however long (found in the browser check)', async () => {
    render({ summary: { ...FIXTURE, languages: FIXTURE.languages.map((l) => ({ ...l, code: `${l.code}-long-code` })) } })
    await loaded()
    for (const code of table().getAllByText(/-long-code$/)) expect(getComputedStyle(code).whiteSpace).toBe('nowrap')
  })

  it('says no language is in setup or active when every language is retired', async () => {
    render({
      summary: {
        ...FIXTURE,
        counts: { ...FIXTURE.counts, languages: { draft: 0, active: 0, retired: 2 } },
        languages: [],
      },
    })
    await loaded()
    expect(table().getByText('No language is in setup or active.')).toBeInTheDocument()
    expect(table().queryByRole('table')).not.toBeInTheDocument()
  })

  it.each(['light', 'dark'] as const)('has no accessibility violations in the %s scheme', async (mode) => {
    localStorage.setItem('mui-mode', mode)
    try {
      const { container } = render({ summary: FIXTURE })
      await loaded()
      expect(await axe(container)).toHaveNoViolations()
    } finally {
      localStorage.removeItem('mui-mode')
    }
  })
})

