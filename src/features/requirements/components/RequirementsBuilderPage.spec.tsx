import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router'

import { SideNavContent } from '@/app/layout/SideNav'
import { RequireSession } from '@/features/auth'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { UnsavedChangesProvider } from '@/shared/ui/unsaved-changes'
import { LocationProbe, TestProviders } from '@/test/providers'

import { RequirementsBuilderPage } from './RequirementsBuilderPage'

const ENGINE = 'feed-the-monster'
const BUILDER = `/inventory/requirements/${ENGINE}/edit`
const VERSIONS = `/inventory/requirements/${ENGINE}/versions`
const ACTIVITY_LIBRARY = `/activity-library?engine=${ENGINE}`

/** The signed-in shell's pieces the guard works with: the sidebar, the guard's provider, `main` and a browser router. */
function Shell() {
  return (
    <UnsavedChangesProvider>
      <SideNavContent />
      <main>
        <Outlet />
      </main>
    </UnsavedChangesProvider>
  )
}

/**
 * Renders the builder as the app does (browser history, so the guard's own entry and Back are real), starting at
 * `/start`, a page with a link to it, unless `url` is given.
 */
function renderBuilder(url = '/start') {
  window.history.replaceState(null, '', url)
  const mock = createMockApi({ signedInAs: 'admin' })
  render(
    <TestProviders api={mock.api}>
      <BrowserRouter>
        <Routes>
          <Route element={<RequireSession />}>
            <Route element={<Shell />}>
              <Route path="/start" element={<Link to={BUILDER}>Open the builder</Link>} />
              <Route path="/inventory/requirements/:engine/edit" element={<RequirementsBuilderPage />} />
              <Route path="*" element={<LocationProbe />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </TestProviders>,
  )
  return mock
}

const here = () => `${window.location.pathname}${window.location.search}`

/** Presses the browser's Back button (jsdom moves through history asynchronously and fires `popstate`). */
const back = () => act(() => window.history.back())

async function openBuilder() {
  const mock = renderBuilder()
  await userEvent.click(await screen.findByRole('link', { name: 'Open the builder' }))
  expect(await screen.findByText('Started from an empty list: nothing is saved for it yet.')).toBeInTheDocument()
  return mock
}

/** Adds a rule: the list now differs from the one loaded. */
async function edit() {
  await userEvent.click(screen.getByRole('button', { name: 'Add rule' }))
  expect(await screen.findByLabelText('Key')).toHaveValue('rule-1')
}

beforeEach(async () => {
  // A test that ends with the guard on leaves a Back in flight (the guard drops its entry on unmount): let it land.
  await new Promise((resolve) => setTimeout(resolve, 20))
})

describe('RequirementsBuilderPage (piece 10, D3; spec 077, US2)', () => {
  it('starts from an empty list for a game with nothing saved', async () => {
    await openBuilder()
    expect(screen.getByRole('heading', { level: 1, name: 'Edit requirements' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save as new version' })).toBeEnabled()
  })

  it('has no accessibility violations', async () => {
    await openBuilder()
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('opens the file picker from an "Import a file" button and imports the chosen file', async () => {
    await openBuilder()
    const button = screen.getByRole('button', { name: 'Import a file' })
    expect(button.tagName).toBe('BUTTON')
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('no file input')
    const pick = jest.spyOn(input, 'click')
    await userEvent.click(button)
    expect(pick).toHaveBeenCalledTimes(1)
    // The browser's picker then reports the chosen file on the hidden input (user-event will not upload to a hidden one).
    const json = JSON.stringify({ rules: [] })
    // jsdom's File has no `text()`; the page reads the file with it, as browsers allow.
    const file = Object.assign(new File([json], 'asset-requirements.json', { type: 'application/json' }), { text: () => Promise.resolve(json) })
    fireEvent.change(input, { target: { files: [file] } })
    expect(await screen.findByText(/^Imported as version/)).toBeInTheDocument()
    await waitFor(() => expect(here()).toBe(VERSIONS))
  })

  it('leaves at once while nothing is edited', async () => {
    await openBuilder()
    await userEvent.click(screen.getByRole('link', { name: 'Back to the activity library' }))
    await waitFor(() => expect(here()).toBe(ACTIVITY_LIBRARY))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks before its own links leave unsaved edits: Cancel keeps them, Discard follows the link', async () => {
    await openBuilder()
    await edit()
    await userEvent.click(screen.getByRole('link', { name: 'Versions' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(dialog).toHaveTextContent('Your edits to this list are not saved.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(here()).toBe(BUILDER)
    expect(screen.getByLabelText('Key')).toHaveValue('rule-1')

    await userEvent.click(screen.getByRole('link', { name: 'Versions' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(here()).toBe(VERSIONS))
  })

  it('asks before "Back to the activity library" leaves unsaved edits, and opens the game on the activity library on Discard (Git Issue #75)', async () => {
    await openBuilder()
    await edit()
    await userEvent.click(screen.getByRole('link', { name: 'Back to the activity library' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(here()).toBe(ACTIVITY_LIBRARY))
  })

  it('asks before a sidebar link leaves unsaved edits, and opens the section on Discard', async () => {
    await openBuilder()
    await edit()
    await userEvent.click(screen.getByRole('link', { name: 'Languages' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(dialog).toHaveTextContent('Your edits to this list are not saved.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(here()).toBe('/languages'))
  })

  it('asks before browser Back leaves unsaved edits: Cancel stays, Discard goes back', async () => {
    await openBuilder()
    await edit()
    await back()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(here()).toBe(BUILDER)
    expect(screen.getByLabelText('Key')).toHaveValue('rule-1')

    await back()
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('link', { name: 'Open the builder' })).toBeInTheDocument()
    expect(here()).toBe('/start')
  })

  it('dry-runs the unsaved list against a picked language and shows each rule\'s result; nothing is saved (R-27, Git Issue #75 review)', async () => {
    const mock = await openBuilder()
    const dryRun = jest.spyOn(mock.api.requirements, 'dryRun')
    await edit()
    await userEvent.type(screen.getByLabelText('Label'), 'Words for zu')
    await userEvent.clear(screen.getByLabelText('Minimum count'))
    await userEvent.type(screen.getByLabelText('Minimum count'), '4')
    const card = screen.getByRole('region', { name: 'Dry run' })
    await userEvent.selectOptions(within(card).getByRole('combobox', { name: 'Dry-run language' }), 'zu')
    await userEvent.click(within(card).getByRole('button', { name: 'Run dry run' }))
    const table = await within(card).findByRole('table')
    expect(dryRun).toHaveBeenCalledWith({ engineSlug: ENGINE, coreSlug: null }, 'zu', [expect.objectContaining({ key: 'rule-1', label: 'Words for zu', minCount: 4 })])
    const cells = within(within(table).getAllByRole('row')[1] as HTMLElement).getAllByRole('cell').map((c) => c.textContent)
    expect(cells.slice(0, 8)).toEqual(['Words for zurule-1', 'Game', 'Words', '4', '0', '0', '4', 'blocking'])
    await expect(mock.api.requirements.versions({ engineSlug: ENGINE, coreSlug: null })).resolves.toEqual([])
  })

  it('saves the list as a new version and opens the versions page; one Back returns to the builder', async () => {
    const mock = await openBuilder()
    await edit()
    await userEvent.type(screen.getByLabelText('Note (what changed and why)'), 'First list')
    await userEvent.click(screen.getByRole('button', { name: 'Save as new version' }))
    expect(await screen.findByText('Saved version 1, now active')).toBeInTheDocument()
    await waitFor(() => expect(here()).toBe(VERSIONS))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    const versions = await mock.api.requirements.versions({ engineSlug: ENGINE, coreSlug: null })
    expect(versions.map((v) => [v.revision, v.note, v.active])).toEqual([[1, 'First list', true]])

    // The guard's own entry was replaced, not left under the versions page.
    await back()
    expect(await screen.findByText(/Editing from version 1/)).toBeInTheDocument()
    expect(here()).toBe(BUILDER)
    await back()
    expect(await screen.findByRole('link', { name: 'Open the builder' })).toBeInTheDocument()
  })
})
