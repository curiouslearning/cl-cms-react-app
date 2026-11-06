import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'

import { errorMessage, ROLES, SignInError, useApi, type Role } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { Notice } from '@/shared/ui/notice'

import { useSession } from './session-context'

/** Why Google sign-in failed, in plain words, with what to do next (spec 010, US2). */
function GoogleFailure({ error }: { readonly error: SignInError }) {
  switch (error.reason) {
    case 'not-allowed':
      return (
        <Notice tone="error" role="alert">
          {error.email ? `${error.email} isn't allowed in the CMS.` : "This Google account isn't allowed in the CMS."} To
          get access, ask a CMS admin to add this address under Users, then sign in again. Or sign in with a different
          Google account.
        </Notice>
      )
    case 'rejected':
      return (
        <Notice tone="error" role="alert">
          Google sign-in couldn't be verified. Try again.
        </Notice>
      )
    case 'unavailable':
      return (
        <Notice tone="error" role="alert">
          Google sign-in is temporarily unavailable on the CMS server. Try again in a moment.
        </Notice>
      )
    case 'cancelled':
      return (
        <Notice tone="error" role="alert">
          Sign-in was cancelled: the Google window was closed before you finished. Try again.
        </Notice>
      )
    case 'popup-blocked':
      return (
        <Notice tone="error" role="alert">
          Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again.
        </Notice>
      )
    case 'network':
      return (
        <Notice tone="error" role="alert">
          Can't reach Google sign-in or the CMS server. Check your connection and try again.
        </Notice>
      )
    case 'failed':
      return (
        <Notice tone="error" role="alert">
          Sign-in failed: {error.message}
        </Notice>
      )
    default: {
      const exhaustive: never = error.reason
      return exhaustive
    }
  }
}

export interface SignInPageProps {
  /** Called once when the page offers Google sign-in, e.g. to hint the browser to download its code (spec 010). */
  readonly onGoogleOffered?: () => void
}

export function SignInPage({ onGoogleOffered }: SignInPageProps = {}) {
  const api = useApi()
  const { state, accept } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [googleError, setGoogleError] = useState<SignInError | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const offered = useRef(false)
  const method = api.session.signIn
  const signedOut = state.status === 'signed-out' ? state : null
  const configured = signedOut?.configured ?? true

  useEffect(() => {
    if (method.kind !== 'google' || offered.current) return
    offered.current = true
    onGoogleOffered?.()
  }, [method.kind, onGoogleOffered])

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

  const signInWithGoogle = async () => {
    // One sign-in at a time: a second click would open a second Google window.
    if (method.kind !== 'google' || running.current) return
    running.current = true
    setBusy(true)
    setGoogleError(null)
    try {
      accept(await method.signIn())
    } catch (e) {
      setGoogleError(e instanceof SignInError ? e : new SignInError('failed', errorMessage(e)))
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const googleLabel = busy
    ? 'Signing in…'
    : googleError?.reason === 'not-allowed'
      ? 'Sign in with a different Google account'
      : 'Sign in with Google'

  return (
    <Stack component="main" sx={{ mx: 'auto', maxWidth: 448, gap: 2, px: 3, py: 8, textAlign: 'center' }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        Curious Learning · Content Management
      </Typography>
      {signedOut?.expired ? (
        <Notice tone="info" role="alert">
          Your session has expired. Sign in again to continue.
        </Notice>
      ) : null}
      {!configured && method.kind === 'mock' ? (
        <Notice tone="info" role="note">
          Google sign-in is not configured on this CMS server: it uses mock sign-in by role. The sign-in provider is
          chosen in the CMS API's settings.
        </Notice>
      ) : null}
      <Typography variant="body2" color="textSecondary">
        Sign in with your Curious Learning Google account to manage content.
      </Typography>
      {method.kind === 'google' ? (
        <>
          {googleError ? <GoogleFailure error={googleError} /> : null}
          <Stack sx={{ alignItems: 'center' }}>
            {/* aria-disabled, not disabled: a disabled button drops keyboard focus to <body> (QA round 1, T011). The
                one-at-a-time guard in signInWithGoogle ignores clicks while busy. */}
            <Button aria-disabled={busy} aria-busy={busy} onClick={() => void signInWithGoogle()}>
              {googleLabel}
            </Button>
          </Stack>
        </>
      ) : (
        <Card>
          <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'left' }}>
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
