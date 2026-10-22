import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderSection } from '@/test/renderSection'

import { GraphemeDetailPage } from './GraphemeDetailPage'

const routes = [
  { path: '/graphemes', element: <p>graphemes list</p> },
  { path: '/graphemes/new', element: <GraphemeDetailPage /> },
  { path: '/graphemes/:id', element: <GraphemeDetailPage /> },
]
const open = (url: string, role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url, role, mock })
const form = (name: string) => screen.findByRole('region', { name })
const C = seedIds.grapheme('c')
const C_SOUND = seedIds.sound('c')

describe('GraphemeDetailPage: new grapheme (spec 007, US2)', () => {
  it('says the text is required and sends nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.graphemes, 'create')
    open('/graphemes/new', 'user', mock)
    const region = within(await form('New grapheme'))
    expect(region.getByText('Language: English (en)')).toBeInTheDocument()
    await userEvent.type(region.getByLabelText('Text'), '   ')
    await userEvent.click(region.getByRole('button', { name: 'Create grapheme' }))
    expect(region.getByText('Text is required.')).toBeInTheDocument()
    expect(region.getByLabelText('Text')).toHaveAttribute('aria-invalid', 'true')
    expect(region.getByLabelText('Text')).toHaveAccessibleDescription('Text is required.')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates the grapheme in the chosen language and opens it', async () => {
    const { router, controls } = open('/graphemes/new')
    const region = within(await form('New grapheme'))
    await userEvent.type(region.getByLabelText('Text'), ' sh ')
    await userEvent.type(region.getByLabelText('Notes'), 'as in ship')
    await userEvent.click(region.getByRole('button', { name: 'Create grapheme' }))
    expect(await screen.findByRole('region', { name: 'Grapheme "sh"' })).toBeInTheDocument()
    const saved = controls.db.graphemes.find((g) => g.text === 'sh')
    expect(saved).toMatchObject({ languageCode: 'en', notes: 'as in ship' })
    expect(router.state.location.pathname).toBe(`/graphemes/${saved?.id ?? ''}`)
    expect(screen.getByText('Grapheme "sh" created')).toBeInTheDocument()
  })

  it('creates in the language the picker chose', async () => {
    const { controls } = renderSection(routes, { url: '/graphemes/new', language: 'sw' })
    const region = within(await form('New grapheme'))
    expect(region.getByText('Language: Swahili (sw)')).toBeInTheDocument()
    await userEvent.type(region.getByLabelText('Text'), 'ng')
    await userEvent.click(region.getByRole('button', { name: 'Create grapheme' }))
    await screen.findByRole('region', { name: 'Grapheme "ng"' })
    expect(controls.db.graphemes.find((g) => g.text === 'ng')?.languageCode).toBe('sw')
  })

  it('shows the server’s conflict message for a duplicate text', async () => {
    open('/graphemes/new')
    const region = within(await form('New grapheme'))
    await userEvent.type(region.getByLabelText('Text'), 'c')
    await userEvent.click(region.getByRole('button', { name: 'Create grapheme' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Grapheme "c" already exists in this language')
  })

  it('returns to the list when the language changes', async () => {
    const { router } = open('/graphemes/new')
    await form('New grapheme')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'hi')
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/graphemes')
  })

  it('stays on the new language\'s list when the language changes while the create is in flight (T022)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.graphemes.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.graphemes, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    const { router, controls } = open('/graphemes/new', 'user', mock)
    const region = within(await form('New grapheme'))
    await userEvent.type(region.getByLabelText('Text'), 'sh')
    await userEvent.click(region.getByRole('button', { name: 'Create grapheme' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
    release()
    expect(await screen.findByText('Grapheme "sh" created')).toBeInTheDocument()
    expect(controls.db.graphemes.find((g) => g.text === 'sh')?.languageCode).toBe('en')
    expect(router.state.location.pathname).toBe('/graphemes')
  })

  it('has no axe violations', async () => {
    const { container } = open('/graphemes/new')
    await form('New grapheme')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('GraphemeDetailPage: a saved grapheme (spec 007, US2)', () => {
  it('saves changed text and notes', async () => {
    const { controls } = open(`/graphemes/${seedIds.grapheme('c')}`)
    const region = within(await form('Grapheme "c"'))
    expect(region.getByLabelText('Text')).toHaveValue('c')
    await userEvent.type(region.getByLabelText('Notes'), 'hard c')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Grapheme saved')).toBeInTheDocument()
    expect(controls.db.graphemes.find((g) => g.id === seedIds.grapheme('c'))?.notes).toBe('hard c')
  })

  it('shows the server’s conflict message when renaming onto an existing text', async () => {
    open(`/graphemes/${seedIds.grapheme('c')}`)
    const region = within(await form('Grapheme "c"'))
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'k')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Grapheme "k" already exists in this language')
  })

  it('deletes after confirmation and opens the list', async () => {
    const { router, controls } = open(`/graphemes/${seedIds.grapheme('z')}`)
    const region = within(await form('Grapheme "z"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete grapheme "z"?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/graphemes')
    expect(controls.db.graphemes.some((g) => g.id === seedIds.grapheme('z'))).toBe(false)
  })

  it('keeps Save and Delete busy while a deletion is pending (T023)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.graphemes.remove
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.graphemes, 'remove').mockImplementation(async (id) => {
      await gate
      return real(id)
    })
    const update = jest.spyOn(mock.api.graphemes, 'update')
    open(`/graphemes/${seedIds.grapheme('z')}`, 'user', mock)
    const region = within(await form('Grapheme "z"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await region.findByText('Deleting…')).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true')
    expect(region.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    expect(update).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    release()
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
  })

  it('keeps the grapheme when the deletion is cancelled', async () => {
    const { controls } = open(`/graphemes/${seedIds.grapheme('z')}`)
    const region = within(await form('Grapheme "z"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(controls.db.graphemes.some((g) => g.id === seedIds.grapheme('z'))).toBe(true)
  })

  it('shows the "in use" message (409) when a word uses its sounds, and keeps it', async () => {
    const { router } = open(`/graphemes/${seedIds.grapheme('d')}`)
    const region = within(await form('Grapheme "d"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Grapheme "d" is used by 1 word (dog) and cannot be deleted')
    expect(router.state.location.pathname).toBe(`/graphemes/${seedIds.grapheme('d')}`)
  })

  it('is read-only for contributors', async () => {
    open(`/graphemes/${seedIds.grapheme('c')}`, 'contributor')
    const region = within(await form('Grapheme "c"'))
    expect(region.getByText('Contributors have read-only access to graphemes.')).toBeInTheDocument()
    expect(region.getByLabelText('Text')).toBeDisabled()
    expect(region.getByLabelText('Notes')).toBeDisabled()
    expect(region.queryByRole('button', { name: /Save|Delete/ })).not.toBeInTheDocument()
  })

  it('offers to try again when the grapheme fails to load (T026)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.graphemes, 'get').mockRejectedValueOnce(new Error('Gateway timeout'))
    open(`/graphemes/${seedIds.grapheme('c')}`, 'user', mock)
    expect(await screen.findByText("Couldn't load the grapheme: Gateway timeout")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await form('Grapheme "c"')).toBeInTheDocument()
  })

  it('says when the grapheme does not exist', async () => {
    open('/graphemes/nope')
    expect(await screen.findByRole('heading', { name: 'Grapheme not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to graphemes' })).toHaveAttribute('href', '/graphemes')
  })

  it('returns to the list when the language changes', async () => {
    const { router } = open(`/graphemes/${seedIds.grapheme('c')}`)
    await form('Grapheme "c"')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/graphemes')
  })

  it('has no axe violations', async () => {
    const { container } = open(`/graphemes/${seedIds.grapheme('c')}`)
    await form('Grapheme "c"')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('GraphemeDetailPage: where it is used (spec 013, US7)', () => {
  const usedIn = async () => within(await screen.findByRole('region', { name: 'Used in' }))
  const renderPage = (url: string, mock = createMockApi({ signedInAs: 'user' })) => open(url, 'user', mock)
  it('lists each content version using a grapheme or its sounds, linked at its schema version (scenario 1)', async () => {
    renderPage(`/graphemes/${C}`)
    const list = within(await (await usedIn()).findByRole('list', { name: 'Used in' }))
    const link = list.getByRole('link', { name: 'FTM references preview — English – ready for 3.0.0 (en)' })
    expect(link).toHaveAttribute('href', `/apps/${PREVIEW_SEED_IDS.app}/contents/${PREVIEW_SEED_IDS.moved}?schemaRevision=2`)
    expect(list.getAllByText(/· schema 3\.0\.0, not active/).length).toBe(2)
    expect(list.getAllByText(/\(a sound\)$/).length).toBeGreaterThan(0)
    expect(list.getAllByText(/\(the grapheme\)$/).length).toBeGreaterThan(0)
  })

  it('explains a refused grapheme delete with the count, and moves focus to the list (scenario 3)', async () => {
    renderPage(`/graphemes/${C}`)
    const form = within(await screen.findByRole('region', { name: 'Grapheme "c"' }))
    await userEvent.click(form.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await form.findByText('Grapheme "c" is used by 2 contents and can’t be deleted while they reference it.')).toBeInTheDocument()
    await userEvent.click(form.getByRole('button', { name: 'Show where' }))
    expect(screen.getByRole('heading', { name: 'Used in' })).toHaveFocus()
  })

  it('explains a refused sound removal and lists the sound’s usages under it (scenario 3)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderPage(`/graphemes/${C}`, mock)
    const sounds = within(await screen.findByRole('region', { name: 'Sounds' }))
    await userEvent.click(await sounds.findByRole('button', { name: 'Remove sound c (/k/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    expect(await sounds.findByText('The sound c (/k/) is used by 2 contents and can’t be deleted while they reference it.')).toBeInTheDocument()
    await userEvent.click(sounds.getByRole('button', { name: 'Show where' }))
    expect(await sounds.findByRole('list', { name: 'Where the sound c (/k/) is used' })).toBeInTheDocument()
    expect(mock.controls.db.sounds.some((s) => s.id === C_SOUND)).toBe(true)
  })

  it('still allows deleting a referenced item’s audio (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const sound = mock.controls.db.sounds.find((s) => s.id === C_SOUND)
    if (sound) sound.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
    await expect(mock.api.graphemes.removeSoundAudio(C, C_SOUND)).resolves.toBeUndefined()
  })

  it('has no accessibility violations with the list', async () => {
    const { container } = renderPage(`/graphemes/${C}`)
    await (await usedIn()).findByRole('list', { name: 'Used in' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
