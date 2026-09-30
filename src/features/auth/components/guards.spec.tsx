import { screen } from '@testing-library/react'

import { renderRoute } from '@/test/render'

import { RedirectIfSignedIn, RequireRole, RequireSession } from './guards'

const secret = { path: '/secret', element: <RequireSession />, children: [{ index: true, element: <p>secret page</p> }] }

describe('RequireSession', () => {
  it('shows the page with a session', async () => {
    renderRoute(<RequireSession />, { path: '/', role: 'contributor', routes: [secret], url: '/secret' })
    expect(await screen.findByText('secret page')).toBeInTheDocument()
  })

  it('sends signed-out people to sign in, remembering where they were going', async () => {
    const { router } = renderRoute(<RequireSession />, { path: '/', routes: [secret], url: '/secret?tab=1' })
    expect(await screen.findByRole('status', { name: 'Current location' })).toHaveTextContent('/sign-in')
    expect(router.state.location.state).toEqual({ from: '/secret?tab=1' })
  })
})

describe('RedirectIfSignedIn', () => {
  const signIn = { path: '/sign-in', element: <RedirectIfSignedIn />, children: [{ index: true, element: <p>sign-in form</p> }] }

  it('shows the sign-in form when signed out', async () => {
    renderRoute(<p>home</p>, { path: '/', routes: [signIn], url: '/sign-in' })
    expect(await screen.findByText('sign-in form')).toBeInTheDocument()
  })

  it('sends signed-in people to the CMS home', async () => {
    renderRoute(<p>home</p>, { path: '/', role: 'user', routes: [signIn], url: '/sign-in' })
    expect(await screen.findByText('home')).toBeInTheDocument()
  })

  it('sends signed-in people on to the page they asked for', async () => {
    renderRoute(<p>home</p>, { path: '/', role: 'user', routes: [signIn], url: '/sign-in', state: { from: '/inventory' } })
    expect(await screen.findByRole('status', { name: 'Current location' })).toHaveTextContent('/inventory')
  })
})

describe('RequireRole', () => {
  const admin = {
    path: '/users',
    element: <RequireRole requires="admin" />,
    children: [{ index: true, element: <p>user management</p> }],
  }

  it('renders the page for a role that qualifies', async () => {
    renderRoute(<p>home</p>, { path: '/', role: 'admin', routes: [admin], url: '/users' })
    expect(await screen.findByText('user management')).toBeInTheDocument()
  })

  it('refuses other roles without rendering the page', async () => {
    renderRoute(<p>home</p>, { path: '/', role: 'user', routes: [admin], url: '/users' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(screen.queryByText('user management')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the CMS' })).toHaveAttribute('href', '/')
  })

  it('checks editor rights', async () => {
    const editor = { path: '/languages/new', element: <RequireRole requires="editor" />, children: [{ index: true, element: <p>form</p> }] }
    renderRoute(<p>home</p>, { path: '/', role: 'contributor', routes: [editor], url: '/languages/new' })
    expect(await screen.findByText('You are not authorized to view this page.')).toBeInTheDocument()
  })
})
