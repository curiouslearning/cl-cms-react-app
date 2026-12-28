import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { seedIds } from '@/shared/api/mock/seed'
import { expectNoViolations, sectionReady } from '@/test/a11y'
import { renderApp } from './test/renderApp'

/** Accessibility of the language library's detail panel, dialogs and filter bar (Git Issue 172): see `a11y.spec.tsx`. */

jest.setTimeout(30_000)

describe('accessibility: axe finds no violations (spec 004)', () => {
  describe('the language library (spec 016, FR-040)', () => {
    const TABS = ['letters', 'phonemes', 'syllables', 'words', 'sentences'] as const
    const FIRST_FIELD = { letters: 'Text', phonemes: 'Label', syllables: 'Text', words: 'Text', sentences: 'Text' } as const

    it.each(TABS)('the detail panel of the first item on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      const table = await screen.findByRole('table')
      await userEvent.click(within(table).getAllByRole('button').find((b) => b.getAttribute('aria-labelledby')?.endsWith('-text')) as HTMLElement)
      const aside = await screen.findByRole('complementary', { name: 'Asset detail' })
      await within(aside).findByRole('heading', { name: 'Used by', level: 3 })
      await expectNoViolations()
    })

    it.each(TABS)('the "Add or upload" dialog on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      await userEvent.click(await screen.findByRole('button', { name: 'Add or upload' }))
      const dialog = await screen.findByRole('dialog', { name: /^Add a/ })
      await within(dialog).findByLabelText(FIRST_FIELD[tab])
      await expectNoViolations()
    })

    it.each(TABS)('the "Edit" dialog on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      const table = await screen.findByRole('table')
      await userEvent.click(within(table).getAllByRole('button').find((b) => b.getAttribute('aria-labelledby')?.endsWith('-text')) as HTMLElement)
      await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
      const dialog = await screen.findByRole('dialog', { name: /^Edit/ })
      await within(dialog).findByLabelText(FIRST_FIELD[tab])
      await expectNoViolations()
    })

    it('the delete confirmation and the referenced-letter notice', async () => {
      renderApp({ url: `/library?tab=letters&asset=${seedIds.grapheme('c')}`, signedInAs: 'user' })
      await sectionReady('Language library')
      await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
      await screen.findByRole('alertdialog')
      await expectNoViolations()
      await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
      await screen.findByRole('button', { name: 'Show where' })
      await expectNoViolations()
    })

    it('the filter bar with a refused filter, an empty result and the read-only note', async () => {
      const first = renderApp({ url: '/library?tab=words&usedBy=gone', signedInAs: 'user' })
      await screen.findByRole('button', { name: 'Clear filters' })
      await expectNoViolations()
      first.unmount()
      const second = renderApp({ url: '/library?tab=words&q=zzz', signedInAs: 'contributor' })
      await screen.findByText('No items match these filters')
      await screen.findByText('Contributors have read-only access to the library.')
      await expectNoViolations()
      second.unmount()
    })
  })
})
