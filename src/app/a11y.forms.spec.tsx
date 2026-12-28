import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { expectNoViolations, sectionReady } from '@/test/a11y'
import { renderApp } from './test/renderApp'

/** Accessibility of the editor forms and an app's content, and the language selects' names (Git Issue 172): see `a11y.spec.tsx`. */

jest.setTimeout(30_000)

describe('accessibility: axe finds no violations (spec 004)', () => {
  it.each([
    ['/languages/new', 'user'],
    ['/languages/sw/edit', 'user'],
    ['/apps/new', 'admin'],
    ['/apps/40000000-0000-4000-8000-000000000001/edit', 'admin'],
    // Spec 013: the schema builder.
    ['/apps/40000000-0000-4000-8000-000000000001/schema', 'admin'],
    // Git Issue #75: the requirements editor (a book's list).
    ['/inventory/requirements/word-garden/edit?book=the-fox', 'admin'],
    ['/apps/40000000-0000-4000-8000-000000000001/contents/new', 'user'],
  ] as const)('the editor form at %s', async (url, role) => {
    renderApp({ url, signedInAs: role })
    // The language form is a page of its own with no card heading (spec 077, US3); the others have h2 card titles.
    if (url.startsWith('/languages/')) await screen.findByLabelText('Display name')
    else await screen.findAllByRole('heading', { level: 2 })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
    await expectNoViolations()
  })

  it('a content’s JSON tab and an opened level (spec 008)', async () => {
    renderApp({ url: '/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001', signedInAs: 'user' })
    await sectionReady('Game library')
    await userEvent.click(await screen.findByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open Puzzle 1' }))
    await expectNoViolations()
    await userEvent.click(screen.getByRole('tab', { name: 'JSON' }))
    await expectNoViolations()
  })

  it.each(['/apps/40000000-0000-4000-8000-000000000001', '/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001'])(
    'names every language select on %s distinctly from the header’s picker (spec 008)',
    async (url) => {
      renderApp({ url, signedInAs: 'user' })
      await sectionReady('Game library')
      const names = screen.getAllByRole('combobox').map((c) => document.querySelector(`label[for="${c.id}"]`)?.textContent ?? '')
      expect(names).toContain('Language')
      expect(new Set(names).size).toBe(names.length)
    },
  )

  it('names the Language assets page’s picker apart from the header’s (CLT-130 QA, spec 008)', async () => {
    renderApp({ url: '/inventory/requirements/language-assets', signedInAs: 'user' })
    await sectionReady('Language assets')
    await screen.findByLabelText('Language to check')
    const names = screen.getAllByRole('combobox').map((c) => document.querySelector(`label[for="${c.id}"]`)?.textContent ?? '')
    expect(names).toContain('Language')
    expect(new Set(names).size).toBe(names.length)
  })
})
