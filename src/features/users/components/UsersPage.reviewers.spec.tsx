import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { Role } from '@/shared/api'
import type { MockControls } from '@/shared/api/mock/createMockApi'

const EMAIL = 'juma@partner.org'
const CHANGED = 'This reviewer was changed meanwhile. The languages shown are the ones they have now; choose again and save.'
const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const row = async () => within((await screen.findByRole('cell', { name: EMAIL })).closest('tr') ?? document.body)

const withReviewer = (role: Role, reviewLanguages: string[], deactivated = false) => (controls: MockControls) => {
  const user = { id: '00000000-0000-4000-8000-000000000061', email: EMAIL, role, note: null, addedBy: null, createdAt: '2026-12-28T10:00:00.000Z', status: 'active' as const, deactivatedAt: null, reviewLanguages }
  if (deactivated) controls.db.removedUsers.push({ ...user, status: 'deactivated', deactivatedAt: '2026-12-28T11:00:00.000Z' })
  else controls.db.users.push(user)
}
/** Another admin deactivates the reviewer while the page is open. */
const deactivated = (controls: MockControls) => {
  controls.db.users = controls.db.users.filter((u) => u.email !== EMAIL)
  withReviewer('game-reviewer', ['sw'], true)(controls)
}
const answer = async (button: string) => userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: button }))
const stored = (controls: MockControls) => controls.db.users.find((u) => u.email === EMAIL)

describe('UsersPage: letting a reviewer in (Git Issue 61, US4)', () => {
  it('asks for the languages of a reviewer only, and adds them with the chosen ones', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const add = await region('Add user')
    expect(add.queryByRole('group', { name: 'Languages they review' })).not.toBeInTheDocument()
    await userEvent.type(add.getByLabelText('Email'), EMAIL)
    await userEvent.selectOptions(add.getByLabelText('Permission level'), 'asset-reviewer')
    const languages = within(await add.findByRole('group', { name: 'Languages they review' }))
    await userEvent.click(await languages.findByRole('checkbox', { name: 'Swahili (sw)' }))
    await userEvent.click(languages.getByRole('checkbox', { name: 'English (en)' }))
    await userEvent.click(languages.getByRole('checkbox', { name: 'English (en)' }))
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect((await row()).getByText('Languages: sw')).toBeInTheDocument()
    expect(stored(controls)).toMatchObject({ role: 'asset-reviewer', reviewLanguages: ['sw'] })
    expect(add.getByLabelText('Permission level')).toHaveValue('user')
    expect(add.queryByRole('group', { name: 'Languages they review' })).not.toBeInTheDocument()
  })

  it('sends no languages for staff, even ones ticked before the level changed back', async () => {
    const { api } = renderApp({ url: '/users', signedInAs: 'admin' })
    const sent = jest.spyOn(api.users, 'add')
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), EMAIL)
    await userEvent.selectOptions(add.getByLabelText('Permission level'), 'game-reviewer')
    await userEvent.click(await add.findByRole('checkbox', { name: 'Swahili (sw)' }))
    await userEvent.selectOptions(add.getByLabelText('Permission level'), 'contributor')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    await row()
    expect(sent).toHaveBeenCalledWith({ email: EMAIL, note: '', role: 'contributor' })
  })

  it("changes a reviewer's languages in a dialog", async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog', { name: `Languages of ${EMAIL}` }))
    expect(await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })).toBeChecked()
    await userEvent.click(dialog.getByRole('checkbox', { name: 'English (en)' }))
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(stored(controls)?.reviewLanguages).toEqual(['sw', 'en'])
    expect((await row()).getByText('Languages: sw, en')).toBeInTheDocument()
  })

  it('gives the role and the languages of a reviewer room to be read', async () => {
    renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('asset-reviewer', []) })
    const role = await screen.findByRole('combobox', { name: `Role of ${EMAIL}` })
    expect(role.closest('td')?.firstElementChild).toHaveStyle({ minWidth: '9rem' })
  })

  it("goes on without a reviewer's language that was deleted since the page loaded, and saves the others (Git Issue 181)", async () => {
    const { api, controls } = renderApp({
      url: '/users',
      signedInAs: 'admin',
      beforeRender: (c) => {
        const swahili = c.db.languages.find((l) => l.code === 'sw')
        if (swahili) c.db.languages.push({ ...swahili, code: 'de', displayName: 'German' })
        withReviewer('game-reviewer', ['sw', 'de'])(c)
      },
    })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByRole('checkbox', { name: 'German (de)' })).toBeChecked()
    await api.languages.remove('de')
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    expect(await dialog.findByText(CHANGED)).toBeInTheDocument()
    expect(await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })).toBeChecked()
    expect(dialog.queryByRole('checkbox', { name: 'German (de)' })).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole('checkbox', { name: 'English (en)' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(stored(controls)?.reviewLanguages).toEqual(['sw', 'en'])
  })

  it('leaves out of what is saved a language deleted while its box was ticked, which the reviewer did not have', async () => {
    const { api, controls } = renderApp({
      url: '/users',
      signedInAs: 'admin',
      beforeRender: (c) => {
        const swahili = c.db.languages.find((l) => l.code === 'sw')
        if (swahili) c.db.languages.push({ ...swahili, code: 'de', displayName: 'German' })
        withReviewer('game-reviewer', ['sw'])(c)
      },
    })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await userEvent.click(await dialog.findByRole('checkbox', { name: 'German (de)' }))
    await userEvent.click(dialog.getByRole('checkbox', { name: 'English (en)' }))
    await api.languages.remove('de')
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(stored(controls)?.reviewLanguages).toEqual(['sw', 'en'])
  })

  it('keeps the dialog open with the reason when the change fails', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })
    controls.failNext('Internal Server Error')
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    expect(await dialog.findByText('Internal Server Error')).toBeInTheDocument()
  })

  it('says a reviewer without languages sees nothing yet, after staff are changed to one', async () => {
    renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('user', []) })
    expect((await row()).queryByRole('button', { name: /^Change languages/ })).not.toBeInTheDocument()
    await userEvent.selectOptions((await row()).getByRole('combobox', { name: `Role of ${EMAIL}` }), 'Asset reviewer')
    await answer('Change role')
    expect(await (await row()).findByText('No languages: they see nothing yet')).toBeInTheDocument()
  })

  it.each([
    ['user', 'Asset reviewer', `Change ${EMAIL} from User to Asset reviewer?`, /lose every staff page/, 'asset-reviewer'],
    ['game-reviewer', 'Contributor', `Change ${EMAIL} from Game reviewer to Contributor?`, /become staff/, 'contributor'],
  ] as const)('asks before %s becomes %s, and changes nothing on Cancel', async (from, to, title, consequence, role) => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer(from, []) })
    const select = (await row()).getByRole('combobox', { name: `Role of ${EMAIL}` })
    await userEvent.selectOptions(select, to)
    const dialog = await screen.findByRole('alertdialog', { name: title })
    expect(dialog).toHaveTextContent(consequence)
    await answer('Cancel')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(stored(controls)?.role).toBe(from)
    expect(select).toHaveValue(from)
    await userEvent.selectOptions(select, to)
    await answer('Change role')
    await screen.findByText('Role updated')
    expect(stored(controls)?.role).toBe(role)
  })

  it('changes one reviewer role to the other without asking', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('asset-reviewer', ['sw']) })
    await userEvent.selectOptions((await row()).getByRole('combobox', { name: `Role of ${EMAIL}` }), 'Game reviewer')
    await screen.findByText('Role updated')
    expect(stored(controls)).toMatchObject({ role: 'game-reviewer', reviewLanguages: ['sw'] })
  })

  it('sends the role the page showed, and shows the real one when another admin changed it meanwhile', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('user', []) })
    const select = (await row()).getByRole('combobox', { name: `Role of ${EMAIL}` })
    controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, role: 'contributor' as const } : u))
    await userEvent.selectOptions(select, 'Admin')
    expect(await screen.findByText(`The role of ${EMAIL} was changed by someone else; reload and try again`)).toBeInTheDocument()
    await waitFor(() => expect(select).toHaveValue('contributor'))
    expect(stored(controls)?.role).toBe('contributor')
  })

  it('loads the list again after any failed role change, which may have been saved', async () => {
    const { api, controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('user', []) })
    const select = (await row()).getByRole('combobox', { name: `Role of ${EMAIL}` })
    jest.spyOn(api.users, 'update').mockImplementationOnce(() => {
      controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, role: 'contributor' as const } : u))
      return Promise.reject(new Error('The answer was lost'))
    })
    await userEvent.selectOptions(select, 'Contributor')
    expect(await screen.findByText('The answer was lost')).toBeInTheDocument()
    await waitFor(() => expect(select).toHaveValue('contributor'))
  })

  it('refuses languages for a reviewer who is staff by now: the dialog closes, the reason and the real role show', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })
    controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, role: 'user' as const, reviewLanguages: [] } : u))
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    expect(await screen.findByText(/was changed by someone else/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await row()).getByRole('combobox', { name: `Role of ${EMAIL}` })).toHaveValue('user')
    expect((await row()).queryByRole('button', { name: /^Change languages/ })).not.toBeInTheDocument()
    // The button that opened the dialog is gone: focus is on the row's action (Git Issue 181).
    await waitFor(() => expect(screen.getByRole('button', { name: `Deactivate ${EMAIL}` })).toHaveFocus())
  })

  it('puts the focus on "Reactivate" when the dialog closes itself because the reviewer was deactivated (Git Issue 181)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })
    deactivated(controls)
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: `Reactivate ${EMAIL}` })).toHaveFocus())
  })

  it('does not give back a language another admin took away while the dialog was open: it says why, shows the real list and saves from there (Git Issue 181)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw', 'en']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await userEvent.click(await dialog.findByRole('checkbox', { name: 'Hindi (hi)' }))
    controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, reviewLanguages: ['en'] } : u))
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    expect(await dialog.findByText(CHANGED)).toBeInTheDocument()
    expect(stored(controls)?.reviewLanguages).toEqual(['en'])
    expect(await dialog.findByRole('checkbox', { name: 'English (en)' })).toBeChecked()
    expect(dialog.getByRole('checkbox', { name: 'Swahili (sw)' })).not.toBeChecked()
    expect(dialog.getByRole('checkbox', { name: 'Hindi (hi)' })).not.toBeChecked()
    await userEvent.click(dialog.getByRole('checkbox', { name: 'Hindi (hi)' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(stored(controls)?.reviewLanguages).toEqual(['en', 'hi'])
    expect((await row()).getByText('Languages: en, hi')).toBeInTheDocument()
  })

  it('closes the dialog with the reason when the users cannot be loaded again after a conflict (Git Issue 181)', async () => {
    const { api, controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('game-reviewer', ['sw', 'en']) })
    await userEvent.click((await row()).getByRole('button', { name: `Change languages of ${EMAIL}` }))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('checkbox', { name: 'Swahili (sw)' })
    controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, reviewLanguages: ['en'] } : u))
    jest.spyOn(api.users, 'list').mockRejectedValueOnce(new Error('No answer'))
    await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
    expect(await screen.findByText(`Languages of ${EMAIL} not saved: The languages of ${EMAIL} were changed by someone else; reload and try again`)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: `Change languages of ${EMAIL}` })).toHaveFocus()
  })

  describe('a save whose dialog was cancelled out of while it ran (Git Issue 181)', () => {
    const OTHER = 'asha@partner.org'
    const both = (controls: MockControls) => {
      withReviewer('game-reviewer', ['sw'])(controls)
      controls.db.users = controls.db.users.flatMap((u) => (u.email === EMAIL ? [u, { ...u, id: '00000000-0000-4000-8000-000000000062', email: OTHER }] : [u]))
    }
    const openDialog = async (email: string) => {
      await userEvent.click(await screen.findByRole('button', { name: `Change languages of ${email}` }))
      return within(await screen.findByRole('dialog', { name: `Languages of ${email}` }))
    }
    /** Juma's save held back and cancelled out of. */
    const cancel = async () => {
      const { api, controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: both })
      const update = api.users.update
      let go: () => void = () => undefined
      const held = new Promise<void>((resolve) => (go = resolve))
      const sent = jest.spyOn(api.users, 'update').mockImplementationOnce(async (...args) => {
        await held
        return update(...args)
      })
      const first = await openDialog(EMAIL)
      await userEvent.click(await first.findByRole('checkbox', { name: 'Hindi (hi)' }))
      await userEvent.click(first.getByRole('button', { name: 'Save languages' }))
      await waitFor(() => expect(sent).toHaveBeenCalled())
      await userEvent.click(first.getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      return { api, controls, go }
    }
    /** The same, then `email`'s dialog opened and English ticked in it. */
    const cancelAndOpen = async (email: string) => {
      const cancelled = await cancel()
      const second = await openDialog(email)
      await userEvent.click(await second.findByRole('checkbox', { name: 'English (en)' }))
      return cancelled
    }
    const expectUntouched = (email: string) => {
      const dialog = within(screen.getByRole('dialog', { name: `Languages of ${email}` }))
      expect(dialog.getByRole('checkbox', { name: 'English (en)' })).toBeChecked()
      expect(dialog.getByRole('checkbox', { name: 'Swahili (sw)' })).toBeChecked()
      expect(dialog.queryByRole('alert')).not.toBeInTheDocument()
    }

    it("leaves another reviewer's dialog and its ticks alone when it succeeds", async () => {
      const { controls, go } = await cancelAndOpen(OTHER)
      go()
      expect(await screen.findByText('Languages updated')).toBeInTheDocument()
      expect(stored(controls)?.reviewLanguages).toEqual(['sw', 'hi'])
      expectUntouched(OTHER)
    })

    it("leaves the same reviewer's dialog, opened again, alone when it succeeds; its own save then starts from what was saved", async () => {
      const { api, controls, go } = await cancelAndOpen(EMAIL)
      go()
      expect(await screen.findByText('Languages updated')).toBeInTheDocument()
      expectUntouched(EMAIL)
      const dialog = within(screen.getByRole('dialog', { name: `Languages of ${EMAIL}` }))
      await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
      expect(await dialog.findByText(CHANGED)).toBeInTheDocument()
      // Known on the page already, so the list the dialog opened with is not sent.
      expect(api.users.update).toHaveBeenCalledTimes(1)
      expect(await dialog.findByRole('checkbox', { name: 'Hindi (hi)' })).toBeChecked()
      expect(dialog.getByRole('checkbox', { name: 'English (en)' })).not.toBeChecked()
      await userEvent.click(dialog.getByRole('checkbox', { name: 'English (en)' }))
      await userEvent.click(dialog.getByRole('button', { name: 'Save languages' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(stored(controls)?.reviewLanguages).toEqual(['sw', 'hi', 'en'])
    })

    it('says whose languages were not saved, and why, when it fails', async () => {
      const { controls, go } = await cancelAndOpen(OTHER)
      controls.failNext('Internal Server Error')
      go()
      expect(await screen.findByText(`Languages of ${EMAIL} not saved: Internal Server Error`)).toBeInTheDocument()
      expectUntouched(OTHER)
    })

    it.each([OTHER, EMAIL])('says so when it is refused as out of date, and leaves the open dialog of %s alone', async (email) => {
      const { controls, go } = await cancelAndOpen(email)
      controls.db.users = controls.db.users.map((u) => (u.email === EMAIL ? { ...u, reviewLanguages: [] } : u))
      go()
      expect(await screen.findByText(`Languages of ${EMAIL} not saved: The languages of ${EMAIL} were changed by someone else; reload and try again`)).toBeInTheDocument()
      expectUntouched(email)
    })

    it('moves the focus of "Change languages" to the row\'s action when the reviewer turns out to be deactivated', async () => {
      const { controls, go } = await cancel()
      expect(screen.getByRole('button', { name: `Change languages of ${EMAIL}` })).toHaveFocus()
      deactivated(controls)
      go()
      expect(await screen.findByText(`Languages of ${EMAIL} not saved: User not found`)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Reactivate ${EMAIL}` })).toHaveFocus()
    })
  })

  it('brings a deactivated reviewer back with their languages', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin', beforeRender: withReviewer('asset-reviewer', ['sw'], true) })
    expect((await row()).queryByRole('button', { name: /^Change languages/ })).not.toBeInTheDocument()
    await userEvent.click((await row()).getByRole('button', { name: `Reactivate ${EMAIL}` }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reactivate' }))
    await screen.findByText('Reactivated')
    expect(stored(controls)).toMatchObject({ role: 'asset-reviewer', reviewLanguages: ['sw'] })
  })
})

describe('UsersPage where the server has reviewers switched off (Git Issue 61, REVIEWERS_ENABLED)', () => {
  const switchedOff = (then: (controls: MockControls) => void) => (controls: MockControls) => {
    controls.db.reviewersEnabled = false
    controls.signInAs('admin')
    then(controls)
  }
  const options = (select: HTMLElement) => within(select).getAllByRole('option').map((o) => o.textContent)

  it('offers no reviewer level, and shows a reviewer who has one', async () => {
    renderApp({ url: '/users', signedInAs: 'admin', beforeRender: switchedOff(withReviewer('asset-reviewer', ['sw'])) })
    const add = await region('Add user')
    expect(options(add.getByLabelText('Permission level')).join()).not.toMatch(/reviewer/i)
    const role = (await row()).getByRole('combobox', { name: `Role of ${EMAIL}` })
    expect(role).toHaveValue('asset-reviewer')
    expect(options(role)).toEqual(['Admin', 'User', 'Contributor', 'Asset reviewer'])
  })

  it('shows why the server refused when it was switched off after the page loaded', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), EMAIL)
    await userEvent.selectOptions(add.getByLabelText('Permission level'), 'asset-reviewer')
    controls.db.reviewersEnabled = false
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(await screen.findByText('Reviewer accounts are not switched on in this environment')).toBeInTheDocument()
    expect(add.getByLabelText('Email')).toHaveValue(EMAIL)
  })
})
