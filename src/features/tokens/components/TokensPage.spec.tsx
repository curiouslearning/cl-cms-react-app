import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderRoute } from '@/test/render'

import { TokensPage } from './TokensPage'

const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const render = (role: 'admin' | 'user' | 'contributor') => renderRoute(<TokensPage />, { path: '/tokens', role })

describe('TokensPage (US7)', () => {
  it('asks for a name inline and creates nothing', async () => {
    const { controls } = render('user')
    const create = await region('Create MCP token')
    await userEvent.click(create.getByRole('button', { name: 'Create token' }))
    expect(create.getByRole('alert')).toHaveTextContent('Give the token a name')
    expect(create.getByLabelText('Token name')).toHaveFocus()
    await userEvent.type(create.getByLabelText('Token name'), 'x')
    expect(create.getByRole('alert')).toHaveTextContent('')
    expect(controls.db.tokens).toHaveLength(4)
  })

  it('shows a new token once, copies it, and lists it by its last four characters', async () => {
    const user = userEvent.setup()
    render('user')
    const create = await region('Create MCP token')
    await user.type(create.getByLabelText('Token name'), 'ci bot')
    await user.click(create.getByRole('radio', { name: /Edit/ }))
    await user.click(create.getByRole('button', { name: 'Create token' }))

    const dialog = within(await screen.findByRole('dialog', { name: 'New MCP token — ci bot' }))
    expect(dialog.getByText(/this token is shown only once/)).toBeInTheDocument()
    const value = dialog.getByLabelText('Token value').textContent ?? ''
    expect(value).toMatch(/^crmcp_[0-9a-f]{48}$/)

    await user.click(dialog.getByRole('button', { name: 'Copy token' }))
    expect(await navigator.clipboard.readText()).toBe(value)
    expect(dialog.getByRole('button', { name: '✓ Copied!' })).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Token copied to clipboard')
    // In the success color, not the body text color (QA MUI-5, T032).
    expect(getComputedStyle(dialog.getByRole('status')).color).toBe('var(--mui-palette-success-main)')

    await user.click(dialog.getByRole('button', { name: "I've saved it — close" }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const own = await region('Your tokens')
    const row = within(own.getByRole('cell', { name: 'ci bot' }).closest('tr') ?? document.body)
    expect(row.getByText(`crmcp_…${value.slice(-4)}`)).toBeInTheDocument()
    expect(row.getByText('edit')).toBeInTheDocument()
    // "Created" in local time, with the full local time and zone on hover (spec 005, D-2).
    expect(row.getByText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)).toHaveAccessibleDescription(expect.stringMatching(/\d{4}.*UTC/))
    expect(screen.queryByText(value)).not.toBeInTheDocument()
  })

  it('selects the value and explains when copying fails', async () => {
    const user = userEvent.setup()
    render('user')
    const create = await region('Create MCP token')
    await user.type(create.getByLabelText('Token name'), 'laptop 2')
    await user.click(create.getByRole('button', { name: 'Create token' }))
    const dialog = within(await screen.findByRole('dialog'))
    jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'))
    await user.click(dialog.getByRole('button', { name: 'Copy token' }))
    expect(dialog.getByRole('status')).toHaveTextContent('Copy failed — the token is selected, press Ctrl+C / ⌘C to copy it')
    expect(window.getSelection()?.toString()).toBe(dialog.getByLabelText('Token value').textContent)
  })

  it('describes the edit permission without promote/demote or manifests (spec 044, US3)', async () => {
    render('user')
    const create = await region('Create MCP token')
    expect(create.getByRole('radio', { name: /Edit/ }).closest('label')).toHaveTextContent('(also edits content and the language library)')
    const all = await region('Your tokens')
    expect(all.getAllByText('edit')[0]?.closest('[title]')).toHaveAttribute('title', 'Uploads plus edits: version notes, content and the language library')
    expect(document.body).not.toHaveTextContent(/promote|demote|manifest/i)
  })

  it('offers contributors upload-only tokens', async () => {
    render('contributor')
    const create = await region('Create MCP token')
    expect(create.getByRole('radio', { name: /Upload only/ })).toBeChecked()
    expect(create.queryByRole('radio', { name: /Edit/ })).not.toBeInTheDocument()
  })

  it('deletes your own token after confirmation', async () => {
    const { controls } = render('user')
    const own = await region('Your tokens')
    await userEvent.click(await own.findByRole('button', { name: 'Delete token laptop' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete token "laptop" (…b2e4)?' })
    expect(confirm).toHaveTextContent('Any MCP client using it loses access immediately.')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    expect(await own.findByText('No tokens yet — create one above.')).toBeInTheDocument()
    expect(controls.db.tokens.some((t) => t.id === 'tok-3')).toBe(false)
  })

  it('shows admins every token grouped by owner, deletable', async () => {
    const { controls } = render('admin')
    const all = await region('All tokens (admin)')
    expect(all.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'admin@curiouslearning.org (2)',
      'contributor@curiouslearning.org (1)',
      'editor@curiouslearning.org (1)',
    ])
    const contributor = within(all.getByRole('region', { name: 'Tokens of contributor@curiouslearning.org' }))
    await userEvent.click(contributor.getByRole('button', { name: 'Delete token wordgarden upload bot' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: /owned by contributor@curiouslearning.org/ })).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(controls.db.tokens.some((t) => t.id === 'tok-4')).toBe(false))
  })

  it('hides the all-tokens view from non-admins', async () => {
    render('user')
    await region('Your tokens')
    expect(screen.queryByRole('region', { name: 'All tokens (admin)' })).not.toBeInTheDocument()
  })

  it('names the MCP endpoint /api/mcp with a bearer token, and no x-api-key header (spec 077, US4)', async () => {
    render('user')
    const create = await region('Create MCP token')
    const text = create.getByText(/Personal API tokens authenticate MCP clients/)
    expect(text).toHaveTextContent('Personal API tokens authenticate MCP clients against /api/mcp (as Authorization: Bearer <token>).')
    expect(text).not.toHaveTextContent('x-api-key')
  })
})
