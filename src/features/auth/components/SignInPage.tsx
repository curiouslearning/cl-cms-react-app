import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'

import { errorMessage, ROLES, useApi, type Role } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'

import { useSession } from './session-context'

export function SignInPage() {
  const api = useApi()
  const { state, accept } = useSession()
  const [error, setError] = useState<string | null>(null)
  const method = api.session.signIn
  const signedOut = state.status === 'signed-out' ? state : null
  const configured = signedOut?.configured ?? true

  const signInAs = async (role: Role) => {
    if (method.kind !== 'mock') return
    setError(null)
    try {
      // RedirectIfSignedIn then moves on to the requested page.
      accept(await method.signInAs(role))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Stack component="main" sx={{ mx: 'auto', maxWidth: 448, gap: 2, px: 3, py: 8, textAlign: 'center' }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        Curious Reader · Content CMS
      </Typography>
      {signedOut?.expired ? (
        <Alert severity="info" variant="outlined" sx={{ textAlign: 'left' }}>
          Your session has expired. Sign in again to continue.
        </Alert>
      ) : null}
      {!configured ? (
        <Alert severity="info" variant="outlined" role="note" sx={{ textAlign: 'left' }}>
          Google sign-in is not configured. Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> (and
          redirect URI <code>/admin/auth/callback</code>) to enable the admin login.
        </Alert>
      ) : null}
      <Typography variant="body2" color="text.secondary">
        Sign in with your Curious Learning Google account to manage content.
      </Typography>
      {method.kind === 'redirect' ? (
        configured ? (
          <Stack sx={{ alignItems: 'center' }}>
            <Button asChild>
              <a href={method.url}>Sign in with Google</a>
            </Button>
          </Stack>
        ) : null
      ) : (
        <Card>
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'left' }}>
            Mock mode: choose a role to explore the CMS with sample data.
          </Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {ROLES.map((role) => (
              <Button key={role} variant="outline" onClick={() => void signInAs(role)}>
                Sign in as {role}
              </Button>
            ))}
          </Stack>
        </Card>
      )}
      {error ? (
        <Typography role="alert" variant="body2" color="error">
          {error}
        </Typography>
      ) : null}
    </Stack>
  )
}
