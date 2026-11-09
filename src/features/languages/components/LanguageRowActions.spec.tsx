import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { LanguagesPage } from './LanguagesPage'

const RETIRE_TEXT =
  'A language with content is retired, not deleted: its assets stay in the language library and it disappears from pickers and new manifests.'

function render(role: 'admin' | 'user' | 'contributor' = 'user', mock = createMockApi({ signedInAs: role })) {
  return { mock, ...renderRoute(<LanguagesPage />, { path: '/languages', role, api: mock.api, controls: mock.controls }) }
}
const rowElement = (code: string) => {
  const tr = screen.getByText(code, { selector: 'code' }).closest('tr')
  if (!tr) throw new Error(`no row for ${code}`)
  return tr
}
const row = (code: string) => within(rowElement(code))
/** The row's links and buttons, in order. */
const actionsOf = (code: string) => Array.from(rowElement(code).querySelectorAll('a, button')).map((e) => e.textContent)

describe('LanguageRowActions (spec 017, US2)', () => {
  it('offers one action per allowed transition, named by the API config, plus Seed for languages in setup', async () => {
    render()
    await screen.findByRole('table')
    expect(actionsOf('zu')).toEqual(['Edit', 'Activate', 'Retire', 'Seed from template', 'Delete'])
    expect(actionsOf('sw')).toEqual(['Edit', 'Move to setup', 'Retire', 'Delete'])
    expect(actionsOf('bn')).toEqual(['Edit', 'Reactivate', 'Delete'])
  })

  it('builds the buttons from allowedTransitions, not from the status', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const original = mock.api.languages.listWithCounts.bind(mock.api.languages)
    jest.spyOn(mock.api.languages, 'listWithCounts').mockImplementation(async () =>
      (await original()).map((l) => (l.code === 'sw' ? { ...l, allowedTransitions: [] } : l)),
    )
    render('user', mock)
    await screen.findByRole('table')
    expect(actionsOf('sw')).toEqual(['Edit', 'Delete'])
  })

  it('takes the action names from the config, so a renamed one shows renamed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const original = mock.api.stateMachines.get.bind(mock.api.stateMachines)
    jest.spyOn(mock.api.stateMachines, 'get').mockImplementation(async (path) => {
      const config = await original(path)
      return { ...config, transitions: config.transitions.map((t) => (t.to === 'retired' ? { ...t, label: 'Archive' } : t)) }
    })
    render('user', mock)
    await screen.findByRole('table')
    expect(row('sw').getByRole('button', { name: 'Archive sw' })).toBeInTheDocument()
  })

  it('activates a language straight away: the API is called, the row and a toast show the result', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    const setStatus = jest.spyOn(mock.api.languages, 'setStatus')
    await userEvent.click(row('zu').getByRole('button', { name: 'Activate zu' }))
    expect(await screen.findByText('Language "zu" is now Active')).toBeInTheDocument()
    expect(setStatus).toHaveBeenCalledWith('zu', 'active')
    await waitFor(() => expect(row('zu').getAllByRole('cell')[1]).toHaveTextContent('Active'))
    expect(actionsOf('zu')).toEqual(['Edit', 'Move to setup', 'Retire', 'Delete'])
  })

  it('asks before retiring, with the config text, and changes nothing when cancelled', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    const setStatus = jest.spyOn(mock.api.languages, 'setStatus')
    const retire = row('sw').getByRole('button', { name: 'Retire sw' })
    await userEvent.click(retire)
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire language "sw" (Swahili)?' })
    expect(within(dialog).getByText(RETIRE_TEXT)).toBeInTheDocument()
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(setStatus).not.toHaveBeenCalled()
    await waitFor(() => expect(retire).toHaveFocus())
    expect(row('sw').getAllByRole('cell')[1]).toHaveTextContent('Active')
  })

  it('cancels the retirement with Escape', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    const setStatus = jest.spyOn(mock.api.languages, 'setStatus')
    await userEvent.click(row('sw').getByRole('button', { name: 'Retire sw' }))
    await screen.findByRole('alertdialog')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(setStatus).not.toHaveBeenCalled()
  })

  it('retires after confirmation and tells the header picker (the language leaves the row filter counts of Active)', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    await userEvent.click(row('sw').getByRole('button', { name: 'Retire sw' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Retire' }))
    expect(await screen.findByText('Language "sw" is now Retired')).toBeInTheDocument()
    await waitFor(() => expect(row('sw').getAllByRole('cell')[1]).toHaveTextContent('Retired'))
    expect(actionsOf('sw')).toEqual(['Edit', 'Reactivate', 'Delete'])
    expect((await mock.api.languages.list({ status: ['draft', 'active'] })).some((l) => l.code === 'sw')).toBe(false)
  })

  it('shows the API message for a refused move and reloads the stale row (409 INVALID_TRANSITION)', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    // Somebody else activated Zulu after this page loaded: the row still offers "Activate".
    const zulu = mock.controls.db.languages.find((l) => l.code === 'zu')
    if (zulu) zulu.status = 'active'
    await userEvent.click(row('zu').getByRole('button', { name: 'Activate zu' }))
    expect(await screen.findByText('Cannot change language "zu" from active to active')).toBeInTheDocument()
    await waitFor(() => expect(actionsOf('zu')).toEqual(['Edit', 'Move to setup', 'Retire', 'Delete']))
    expect(row('zu').getAllByRole('cell')[1]).toHaveTextContent('Active')
  })

  it('seeds a language in setup from the English template and reports the created counts', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    const english = mock.controls.db.words.filter((w) => w.languageCode === 'en').length
    await userEvent.click(row('zu').getByRole('button', { name: 'Seed zu from template' }))
    expect(await screen.findByText(/^Language "zu": Seeded \d+ words? and \d+ sentences? from the English template$/)).toBeInTheDocument()
    await waitFor(() => expect(row('zu').getAllByRole('cell')[4]).toHaveTextContent(String(english)))
    // Safe to repeat: the second run creates nothing.
    await userEvent.click(row('zu').getByRole('button', { name: 'Seed zu from template' }))
    expect(await screen.findByText('Language "zu": Seeded 0 words and 0 sentences from the English template')).toBeInTheDocument()
  })

  it('shows the API text when the seed is refused because the language left setup', async () => {
    const { mock } = render()
    await screen.findByRole('table')
    const zulu = mock.controls.db.languages.find((l) => l.code === 'zu')
    if (zulu) zulu.status = 'active'
    await userEvent.click(row('zu').getByRole('button', { name: 'Seed zu from template' }))
    expect(await screen.findByText('Language "zu" is not in setup')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Seed zu from template' })).not.toBeInTheDocument())
  })

  it('shows no actions to contributors', async () => {
    render('contributor')
    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: /^(Activate|Move to setup|Retire|Reactivate|Seed|Delete) [a-z-]+/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument()
  })

  it('has no accessibility violations with the retire confirmation open', async () => {
    const { container } = render()
    await screen.findByRole('table')
    await userEvent.click(row('sw').getByRole('button', { name: 'Retire sw' }))
    await screen.findByRole('alertdialog')
    expect(await axe(document.body)).toHaveNoViolations()
    expect(container).toBeInTheDocument()
  })
})
