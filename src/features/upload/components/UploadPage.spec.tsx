import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { UploadPage } from './UploadPage'

/**
 * The Upload content page as a whole (spec 076, US4): what it loads, the five cards it lays out, the selections it
 * shares between them, and its loading and error states. The cards' own rules are in ReserveCards.spec.tsx and
 * UploadCards.spec.tsx.
 */
const card = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))

const CARDS = [
  'Create engine slug',
  'Create core slug',
  'Upload engine game ZIP',
  'Upload core content ZIP',
  'Upload language pack (ZIP + app icon)',
]

describe('Upload content page (spec 076)', () => {
  it('shows loading until the slugs arrive, then its five cards in order', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let release = () => {}
    const engines = mock.api.slugs.engines.bind(mock.api.slugs)
    jest.spyOn(mock.api.slugs, 'engines').mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(engines()))))
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', ...mock })
    expect(await screen.findByRole('heading', { level: 1, name: 'Upload content' })).toBeInTheDocument()
    expect(screen.getByText('Loading…')).toHaveAttribute('role', 'status')
    release()
    await card(CARDS[0] ?? '')
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(CARDS)
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('fills the cards from the engine and core slugs it loads', async () => {
    renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const engine = await card('Upload engine game ZIP')
    const options = within(engine.getByLabelText('Reserved engine slug')).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(expect.arrayContaining([expect.stringMatching(/^word-garden/), expect.stringMatching(/^story-reader/)]))
  })

  it('preselects a newly reserved core slug in the core upload, and lists it', async () => {
    renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const reserve = await card('Create core slug')
    await userEvent.selectOptions(reserve.getByLabelText('Initialized core-level engine'), 'word-garden')
    await userEvent.type(reserve.getByLabelText('New core slug'), 'river')
    await userEvent.click(reserve.getByRole('button', { name: 'Create core slug' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reserve' }))
    const core = await card('Upload core content ZIP')
    await waitFor(() => expect(core.getByLabelText('Reserved core slug')).toHaveValue('river'))
    expect(core.getByLabelText('Initialized core-level engine')).toHaveValue('word-garden')
  })

  it('shows the error as an alert when the slugs cannot be loaded', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.slugs, 'cores').mockRejectedValueOnce(new Error('The CMS could not list the core slugs'))
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', ...mock })
    expect(await screen.findByRole('alert')).toHaveTextContent('The CMS could not list the core slugs')
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('offers to try again when the upload forms fail to load (spec 077, US1)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.slugs, 'engines').mockRejectedValueOnce(new Error('Slugs are unavailable'))
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api, controls })
    expect(await screen.findByRole('alert')).toHaveTextContent('Slugs are unavailable')
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the upload forms' }))
    expect(await screen.findByRole('heading', { name: 'Create engine slug' })).toBeInTheDocument()
    expect(screen.queryByText('Slugs are unavailable')).not.toBeInTheDocument()
  })
})
