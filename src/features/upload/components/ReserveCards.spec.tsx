import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderRoute } from '@/test/render'

import { UploadPage } from './UploadPage'

const card = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))

describe('slug reservation (US5)', () => {
  it('reserves an engine slug after confirming it is permanent', async () => {
    const { controls } = renderRoute(<UploadPage />, { path: '/upload', role: 'contributor' })
    const engine = await card('Create engine slug')
    await userEvent.type(engine.getByLabelText('New engine slug'), 'math-race')
    await userEvent.click(engine.getByRole('button', { name: 'Create engine slug' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reserve engine slug "math-race"?' })
    expect(dialog).toHaveTextContent('This identity is permanent. It can never be renamed, deleted, or reused.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reserve' }))
    expect(await screen.findByText('Engine slug reserved')).toBeInTheDocument()
    expect(controls.db.engineSlugs).toContain('math-race')
    expect(engine.getByLabelText('New engine slug')).toHaveValue('')
  })

  it('asks for a slug and reports duplicates', async () => {
    renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const engine = await card('Create engine slug')
    await userEvent.click(engine.getByRole('button', { name: 'Create engine slug' }))
    expect(screen.getByText('Enter an engine slug')).toBeInTheDocument()
    await userEvent.type(engine.getByLabelText('New engine slug'), 'word-garden')
    await userEvent.click(engine.getByRole('button', { name: 'Create engine slug' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reserve' }))
    expect(await screen.findByText('Engine slug "word-garden" is already reserved')).toBeInTheDocument()
  })

  it('checks an engine slug\'s format before asking whether to reserve it, and sends nothing when it is wrong (Git Issue 150, US4)', async () => {
    const { api } = renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const reserve = jest.spyOn(api.slugs, 'reserveEngine')
    const engine = await card('Create engine slug')
    await userEvent.type(engine.getByLabelText('New engine slug'), 'Bad Slug!')
    await userEvent.click(engine.getByRole('button', { name: 'Create engine slug' }))
    expect(await screen.findByText('An engine slug can have only lowercase letters, digits and hyphens, must start with a letter or digit, and can be at most 64 characters.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(reserve).not.toHaveBeenCalled()
  })

  it('checks a core slug\'s format before asking whether to reserve it (Git Issue 150, US4)', async () => {
    const { api } = renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const reserve = jest.spyOn(api.slugs, 'reserveCore')
    const core = await card('Create core slug')
    await userEvent.selectOptions(core.getByLabelText('Initialized core-level engine'), 'word-garden')
    await userEvent.type(core.getByLabelText('New core slug'), 'The River')
    await userEvent.click(core.getByRole('button', { name: 'Create core slug' }))
    expect(await screen.findByText('A core slug can have only lowercase letters, digits and hyphens, must start with a letter or digit, and can be at most 64 characters.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(reserve).not.toHaveBeenCalled()
  })

  it('does nothing when the reservation is cancelled', async () => {
    const { controls } = renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const engine = await card('Create engine slug')
    await userEvent.type(engine.getByLabelText('New engine slug'), 'math-race')
    await userEvent.click(engine.getByRole('button', { name: 'Create engine slug' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(controls.db.engineSlugs).not.toContain('math-race')
  })

  it('reserves a core slug for an initialized core-level engine only', async () => {
    const { controls } = renderRoute(<UploadPage />, { path: '/upload', role: 'user' })
    const core = await card('Create core slug')
    const engineSelect = core.getByLabelText('Initialized core-level engine')
    expect(within(engineSelect).getAllByRole('option').map((o) => o.textContent)).toEqual([
      '— pick an initialized core-level engine —',
      'story-reader',
      'word-garden',
    ])
    await userEvent.click(core.getByRole('button', { name: 'Create core slug' }))
    expect(screen.getByText('Pick an engine and enter a core slug')).toBeInTheDocument()
    await userEvent.selectOptions(engineSelect, 'word-garden')
    await userEvent.type(core.getByLabelText('New core slug'), 'river')
    await userEvent.click(core.getByRole('button', { name: 'Create core slug' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Reserve core slug "word-garden/river"?' })).getByRole('button', { name: 'Reserve' }))
    expect(await screen.findByText('Core slug reserved')).toBeInTheDocument()
    expect(controls.db.cores).toContainEqual(expect.objectContaining({ engineSlug: 'word-garden', slug: 'river' }))
  })
})
