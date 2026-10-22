import { useEffect, useState } from 'react'

import { ApiError, errorMessage, useApi, type CheckResult, type Definition, type JsonObject, type VersionSuggestion } from '@/shared/api'

/** How long the builder waits after the last edit before asking the server (spec 013, research R4). */
export const CHECK_DELAY_MS = 400

export type CheckState =
  /** No check for this definition yet (waiting for the pause, or the request is out). */
  | { readonly status: 'checking' }
  | { readonly status: 'ready'; readonly result: CheckResult }
  | { readonly status: 'failed'; readonly message: string }
  /** No check is possible here (a new app has no id yet, G1). */
  | { readonly status: 'off' }

interface Settled {
  readonly definition: Definition
  readonly attempt: number
  readonly state: Extract<CheckState, { status: 'ready' | 'failed' }>
}

/** The reason a check failed, with the place the server named for a malformed definition (400). */
function failure(error: unknown): string {
  const message = errorMessage(error)
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return message
  const first: unknown = error.details[0]
  if (typeof first !== 'object' || first === null) return message
  const path: unknown = Reflect.get(first, 'path')
  const reason: unknown = Reflect.get(first, 'message')
  const where = Array.isArray(path) ? path.map(String).join('.') : ''
  return where && typeof reason === 'string' ? `${message}: ${where}: ${reason}` : message
}

/**
 * Checks `definition` with the server once the admin pauses (U4, research R4): only the latest request's answer is
 * kept, and an answer is shown only while it is about the current definition (the same object: every edit makes a new
 * tree); otherwise the state is `checking`. `retry` asks again after a failure.
 */
export function useSchemaCheck(
  appId: string | null,
  definition: Definition,
): {
  readonly state: CheckState
  readonly retry: () => void
  /** The authoring schema of the latest check without errors (for the preview); `null` before there is one. */
  readonly lastCompiled: JsonObject | null
  /** The suggestion of the latest answered check (kept while a newer one is out, so the version field stays put). */
  readonly lastSuggestion: VersionSuggestion | null
} {
  const api = useApi()
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)
  const [lastCompiled, setLastCompiled] = useState<JsonObject | null>(null)
  const [lastSuggestion, setLastSuggestion] = useState<VersionSuggestion | null>(null)

  useEffect(() => {
    if (appId === null) return undefined
    let active = true
    const timer = setTimeout(() => {
      api.schemas.check(appId, definition).then(
        (result) => {
          if (!active) return
          setSettled({ definition, attempt, state: { status: 'ready', result } })
          if (result.compiled) setLastCompiled(result.compiled)
          setLastSuggestion(result.versionSuggestion)
        },
        (error: unknown) => {
          if (active) setSettled({ definition, attempt, state: { status: 'failed', message: failure(error) } })
        },
      )
    }, CHECK_DELAY_MS)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [api, appId, definition, attempt])

  const state: CheckState =
    appId === null ? { status: 'off' } : settled && settled.definition === definition && settled.attempt === attempt ? settled.state : { status: 'checking' }
  return { state, retry: () => setAttempt((n) => n + 1), lastCompiled, lastSuggestion }
}

/** Whether the latest check allows saving: it is about the current definition and found no error (FR-003). */
export const checkAllowsSave = (state: CheckState): boolean => state.status === 'ready' && state.result.ok
