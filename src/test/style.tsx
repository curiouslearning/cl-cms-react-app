import { ThemeProvider } from '@mui/material/styles'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'

import { theme } from '@/app/theme'

/** Renders with the CMS theme, so tests can read the computed look instead of MUI's class names (Principle III). */
export function renderThemed(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>)
}

/**
 * A computed style property with MUI's own indirections followed (`var(--variant-containedBg)` →
 * `var(--mui-palette-error-main)`), as far as the element defines them. jsdom does not resolve `var()` itself.
 */
export function resolvedStyle(element: Element, property: string): string {
  const style = getComputedStyle(element)
  let value = style.getPropertyValue(property)
  for (let depth = 0; depth < 5; depth += 1) {
    const ref = /^var\((--[\w-]+)\)$/.exec(value.trim())?.[1]
    const next = ref ? style.getPropertyValue(ref) : ''
    if (!ref || !next) break
    value = next
  }
  return value.trim()
}
