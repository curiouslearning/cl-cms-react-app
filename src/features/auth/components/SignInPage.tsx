import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { errorMessage, ROLES, useApi, type Role } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'

import { useSession } from '../model/session-context'

/** Where to return after signing in: the page the guard redirected from, if any. */
function returnPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string') {
    return state.from
  }
  return '/'
}

export function SignInPage() {
  const api = useApi()
  const { state, accept } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const method = api.session.signIn
  const signedOut = state.status === 'signed-out' ? state : null
  const configured = signedOut?.configured ?? true

  const signInAs = async (role: Role) => {
    if (method.kind !== 'mock') return
    setError(null)
    try {
      accept(await method.signInAs(role))
      await navigate(returnPath(location.state), { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">Curious Reader · Content CMS</h1>
      {signedOut?.expired ? (
        <p role="alert" className="border-primary/40 bg-primary/5 rounded-md border px-4 py-3 text-sm">
          Your session has expired. Sign in again to continue.
        </p>
      ) : null}
      {!configured ? (
        <p role="note" className="border-primary/40 bg-primary/5 rounded-md border px-4 py-3 text-left text-sm">
          Google sign-in is not configured. Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> (and
          redirect URI <code>/admin/auth/callback</code>) to enable the admin login.
        </p>
      ) : null}
      <p className="text-muted-foreground text-sm">Sign in with your Curious Learning Google account to manage content.</p>
      {method.kind === 'redirect' ? (
        configured ? (
          <Button asChild className="self-center">
            <a href={method.url}>Sign in with Google</a>
          </Button>
        ) : null
      ) : (
        <Card className="text-left">
          <p className="text-muted-foreground text-sm">Mock mode: choose a role to explore the CMS with sample data.</p>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((role) => (
              <Button key={role} variant="outline" onClick={() => void signInAs(role)}>
                Sign in as {role}
              </Button>
            ))}
          </div>
        </Card>
      )}
      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </main>
  )
}
