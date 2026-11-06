import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import type { ComponentProps } from 'react'

import { RequireLanguage } from '@/features/current-language'
import type { Grapheme, Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'
import { quotedName } from '@/test/names'

import { GraphemeForm } from './GraphemeForm'

type Props = Partial<ComponentProps<typeof GraphemeForm>>

function open(props: Props = {}, { role = 'user', mock = createMockApi({ signedInAs: role }), language }: { role?: Role; mock?: ReturnType<typeof createMockApi>; language?: string } = {}) {
  const onSaved = jest.fn()
  const view = renderSection(
    [{ path: '/host', element: <RequireLanguage>{(l) => <GraphemeForm grapheme={null} language={l} editable={role !== 'contributor'} onSaved={onSaved} {...props} />}</RequireLanguage> }],
    { url: '/host', role, mock, ...(language ? { language } : {}) },
  )
  return { ...view, onSaved }
}
const grapheme = async (mock: ReturnType<typeof createMockApi>, text: string): Promise<Grapheme> => {
  const found = (await mock.api.graphemes.list('en')).find((g) => g.text === text)
  if (!found) throw new Error(text)
  return found
}

describe('GraphemeForm hosted by a page or a dialog (spec 016, T012)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('reports a created grapheme to its host, stays where it is and says so in a toast', async () => {
    const onCreated = jest.fn()
    const { router } = open({ onCreated })
    await userEvent.type(await screen.findByLabelText('Text'), ' sh ')
    await userEvent.click(screen.getByRole('button', { name: 'Create grapheme' }))
    expect(await screen.findByText('Grapheme "sh" created')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'sh', languageCode: 'en' }), true)
    expect(router.state.location.pathname).toBe('/host')
  })

  it('tells its host the language changed while the create ran, so it does not open the new item (T022)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.graphemes.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.graphemes, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    const onCreated = jest.fn()
    open({ onCreated }, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), 'sh')
    await userEvent.click(screen.getByRole('button', { name: 'Create grapheme' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    release()
    await screen.findByText('Grapheme "sh" created')
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'sh', languageCode: 'en' }), false)
  })

  it('keeps what was typed and shows the server’s message when the create fails', async () => {
    const onCreated = jest.fn()
    open({ onCreated })
    await userEvent.type(await screen.findByLabelText('Text'), 'c')
    await userEvent.type(screen.getByLabelText('Notes'), 'hard c')
    await userEvent.click(screen.getByRole('button', { name: 'Create grapheme' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Grapheme "c" already exists in this language')
    expect(screen.getByLabelText('Notes')).toHaveValue('hard c')
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('offers the way out only when given: a button named by closeLabel in a card, "Cancel" when bare', async () => {
    const onClose = jest.fn()
    const first = open({ onClose, closeLabel: 'Back to graphemes' })
    await userEvent.click(await screen.findByRole('button', { name: 'Back to graphemes' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('region', { name: 'New grapheme' })).toBeInTheDocument()
    first.unmount()
    open({ onClose, bare: true })
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('shows the language and takes extra fields inside the form', async () => {
    open({ bare: true, extra: <p>an extra field</p> })
    expect(await screen.findByText('Language: English (en)')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: 'Create grapheme' }).closest('form') as HTMLElement).getByText('an extra field')).toBeInTheDocument()
  })

  it('offers Delete for a saved grapheme unless allowDelete is false, and reports a deletion to its host', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const z = await grapheme(mock, 'z')
    const onDeleted = jest.fn()
    const first = open({ grapheme: z, onDeleted }, { mock })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: quotedName('Delete grapheme "z"?') })).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Grapheme "z" deleted')).toBeInTheDocument()
    expect(onDeleted).toHaveBeenCalledWith(expect.objectContaining({ id: z.id }))
    first.unmount()
    open({ grapheme: z, allowDelete: false }, { mock })
    await screen.findByLabelText('Text')
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('refuses to delete a referenced grapheme (409 REFERENCED): the notice with "Show where", nothing deleted', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const c = await grapheme(mock, 'c')
    const onDeleted = jest.fn()
    const onShowUsages = jest.fn()
    open({ grapheme: c, bare: true, onDeleted, onShowUsages }, { mock })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Grapheme "c" is used by 2 contents and can’t be deleted while they reference it/)
    await userEvent.click(screen.getByRole('button', { name: 'Show where' }))
    expect(onShowUsages).toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
    expect((await mock.api.graphemes.list('en')).some((g) => g.id === seedIds.grapheme('c'))).toBe(true)
  })

  it('is read-only for a contributor, with a Close button in a dialog', async () => {
    const onClose = jest.fn()
    const mock = createMockApi({ signedInAs: 'contributor' })
    open({ grapheme: await grapheme(mock, 'c'), bare: true, onClose }, { role: 'contributor', mock })
    expect(await screen.findByText('Contributors have read-only access to graphemes.')).toBeInTheDocument()
    expect(screen.getByLabelText('Text')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('has no accessibility violations, in a card and bare', async () => {
    const first = open({ onClose: () => undefined })
    await screen.findByLabelText('Text')
    expect(await axe(first.container)).toHaveNoViolations()
    first.unmount()
    const second = open({ bare: true, onClose: () => undefined })
    await screen.findByLabelText('Text')
    expect(await axe(second.container)).toHaveNoViolations()
  })
})
