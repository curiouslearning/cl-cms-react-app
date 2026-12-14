import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router'

import { ConfirmProvider } from './confirm'
import { UnsavedChangesProvider } from './unsaved-changes'
import { useLeaveGuard, useUnsavedChanges } from './unsaved-changes-context'

function Editor() {
  const [dirty, setDirty] = useState(false)
  const [text, setText] = useState('')
  useUnsavedChanges(dirty, 'Your edits to the schema are not saved.')
  const guard = useLeaveGuard()
  return (
    <>
      <h1>Editor</h1>
      <label>
        Name
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setDirty(true)
          }}
        />
      </label>
      <button type="button" onClick={() => setDirty(false)}>
        Save
      </button>
      <button type="button" onClick={() => void guard.leave('/other')}>
        Go elsewhere
      </button>
      <button type="button" onClick={() => void guard.go('/other')}>
        Save and go elsewhere
      </button>
    </>
  )
}

function Where() {
  return <p>at {useLocation().pathname}</p>
}

function setup() {
  render(
    <BrowserRouter>
      <ConfirmProvider>
        <UnsavedChangesProvider>
          <Routes>
            <Route path="/" element={<Link to="/edit">Open the editor</Link>} />
            <Route path="/edit" element={<Editor />} />
            <Route path="/other" element={<h1>Other page</h1>} />
          </Routes>
          <Where />
        </UnsavedChangesProvider>
      </ConfirmProvider>
    </BrowserRouter>,
  )
}

/** Presses the browser's Back button (jsdom moves through history asynchronously and fires `popstate`). */
const back = () => act(() => window.history.back())

async function openEditorAndEdit() {
  setup()
  await userEvent.click(screen.getByRole('link', { name: 'Open the editor' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'x')
}

beforeEach(async () => {
  // A test that ends with the guard on leaves a Back in flight (the guard drops its entry on unmount): let it land.
  await new Promise((resolve) => setTimeout(resolve, 20))
  window.history.replaceState(null, '', '/')
})

describe('unsaved changes guard (spec 077, US2)', () => {
  it('asks before browser Back leaves unsaved edits, and Cancel keeps the page and its edits', async () => {
    await openEditorAndEdit()
    await back()
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(dialog).toHaveTextContent('Your edits to the schema are not saved.')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByText('at /edit')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('x')
    // Back asks again: the guard is still in place.
    await back()
    expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument()
  })

  it('goes back when the person discards', async () => {
    await openEditorAndEdit()
    await back()
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the editor' })).toBeInTheDocument()
  })

  it('keeps the page, its edits and the question when Back is pressed again while it asks; Discard then leaves', async () => {
    await openEditorAndEdit()
    await back()
    await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    await back()
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.getByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument()
    expect(screen.getByText('at /edit')).toBeInTheDocument()
    // The dialog hides the page from the accessibility tree while it is open.
    expect(screen.getByRole('textbox', { name: 'Name', hidden: true })).toHaveValue('x')
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the editor' })).toBeInTheDocument()
  })

  /** Presses Back into the dialog, then makes going back a no-op, as on the tab's first entry (no popstate follows). */
  async function backOnFirstEntry() {
    await openEditorAndEdit()
    await back()
    await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    const noWhere = () => undefined
    return [jest.spyOn(window.history, 'back').mockImplementation(noWhere), jest.spyOn(window.history, 'go').mockImplementation(noWhere)]
  }

  it('on the tab\'s first entry, Discard goes to the CMS home instead', async () => {
    const spies = await backOnFirstEntry()
    try {
      await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
      expect(await screen.findByText('at /', {}, { timeout: 3000 })).toBeInTheDocument()
    } finally {
      spies.forEach((spy) => spy.mockRestore())
    }
  })

  it('does not let the browser prompt again once the person discards (Back leaving the CMS)', async () => {
    const spies = await backOnFirstEntry()
    try {
      await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      const unload = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(unload)
      expect(unload.defaultPrevented).toBe(false)
    } finally {
      spies.forEach((spy) => spy.mockRestore())
    }
  })

  it('after a reload on the guard\'s own entry, Discard still leaves the page (no second guard entry)', async () => {
    // A reload keeps `history.state`: the tab is on the marked copy of the editor's entry when the page starts.
    window.history.replaceState({ usr: null, key: 'home', idx: 0 }, '', '/')
    window.history.pushState({ usr: null, key: 'edit', idx: 1 }, '', '/edit')
    window.history.pushState({ usr: null, key: 'edit', idx: 1, cmsUnsaved: true }, '', '/edit')
    setup()
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'x')
    await back()
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
  })

  it('after a save in place and Forward onto the old guard entry, Discard still leaves the page', async () => {
    await openEditorAndEdit()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    // The save dropped the guard's entry with a Back; let it land, then step Forward onto it again.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    await act(() => window.history.forward())
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'y')
    await back()
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
  })

  it('does not ask when nothing is unsaved', async () => {
    setup()
    await userEvent.click(screen.getByRole('link', { name: 'Open the editor' }))
    await back()
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('does not ask once the edits are saved, and Back then leaves at once', async () => {
    await openEditorAndEdit()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await back()
    expect(await screen.findByText('at /')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks before a guarded link leaves unsaved edits, and follows it on Discard', async () => {
    await openEditorAndEdit()
    await userEvent.click(screen.getByRole('button', { name: 'Go elsewhere' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('at /edit')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Go elsewhere' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('heading', { name: 'Other page' })).toBeInTheDocument()
    // The guard's own history entry was replaced: Back returns to the editor, then to the start.
    await back()
    expect(await screen.findByText('at /edit')).toBeInTheDocument()
    await back()
    expect(await screen.findByText('at /')).toBeInTheDocument()
  })

  it('goes on after a save without leaving the guard\'s entry behind: one Back returns to the editor', async () => {
    await openEditorAndEdit()
    await userEvent.click(screen.getByRole('button', { name: 'Save and go elsewhere' }))
    expect(await screen.findByRole('heading', { name: 'Other page' })).toBeInTheDocument()
    await back()
    expect(await screen.findByText('at /edit')).toBeInTheDocument()
    await back()
    expect(await screen.findByText('at /')).toBeInTheDocument()
  })

  it('warns before the tab is closed or reloaded with unsaved edits', async () => {
    await openEditorAndEdit()
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })
})
