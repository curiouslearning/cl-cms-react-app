import Stack from '@mui/material/Stack'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { Button } from './button'
import { ErrorText } from './layout'

/**
 * Where focus goes when the content a retry loaded replaces the failure while its button had focus: the page's main
 * content (`main#main-content`, focusable), else the page heading, without scrolling. Inside a dialog or alert dialog its
 * own focus trap takes over.
 */
function focusAfterRetry(failure: HTMLElement) {
  if (failure.closest('[role="dialog"], [role="alertdialog"]')) return
  const main = document.getElementById('main-content')
  if (main) {
    main.focus({ preventScroll: true })
    return
  }
  const heading = document.querySelector<HTMLElement>('h1')
  if (!heading) return
  if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}

/**
 * Data that failed to load, with a way to try again (spec 007, T026). The message is announced as an alert. When
 * `onRetry` answers a promise (`useAsync`'s `reload` does), the button says "Trying again…" and ignores presses until
 * it settles; if the content then replaces the failure while the button has focus, focus moves to the main content.
 */
export function LoadFailure({
  message,
  onRetry,
  retryLabel = 'Try again',
}: {
  readonly message: string
  readonly onRetry: () => unknown
  /** The button's accessible name when "Try again" alone wouldn't say what is retried; it starts with "Try again". */
  readonly retryLabel?: string
}) {
  const [pending, setPending] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  // On unmount, before the failure leaves the page: if focus was inside it, send it on rather than to the body.
  useLayoutEffect(() => {
    const failure = box.current
    return () => {
      if (failure && failure.contains(document.activeElement)) focusAfterRetry(failure)
    }
  }, [])

  const retry = () => {
    if (pending) return
    const result = onRetry()
    if (!(result instanceof Promise)) return
    setPending(true)
    void result.finally(() => {
      if (mounted.current) setPending(false)
    })
  }

  return (
    <Stack ref={box} direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
      <ErrorText>{message}</ErrorText>
      {/* aria-disabled, not disabled: the button keeps focus while the retry runs. */}
      <Button
        variant="outline"
        size="sm"
        aria-label={retryLabel === 'Try again' ? undefined : retryLabel}
        aria-disabled={pending ? true : undefined}
        onClick={retry}
      >
        {pending ? 'Trying again…' : 'Try again'}
      </Button>
    </Stack>
  )
}
