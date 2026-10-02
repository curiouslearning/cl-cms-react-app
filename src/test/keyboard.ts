import type { UserEvent } from '@testing-library/user-event'

function describeElement(element: Element | null): string {
  if (!element || element === document.body) return 'the page body'
  const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40) ?? ''
  return `<${element.tagName.toLowerCase()}> "${name}"`
}

/**
 * Presses Tab (or Shift+Tab) until `target` has focus, proving it can be reached with the keyboard alone. Fails with
 * the element that has focus if `target` isn't reached within `max` presses.
 */
export async function tabTo(
  user: UserEvent,
  target: Element,
  { max = 80, shift = false }: { readonly max?: number; readonly shift?: boolean } = {},
): Promise<void> {
  for (let presses = 0; presses < max && document.activeElement !== target; presses += 1) {
    await user.tab({ shift })
  }
  if (document.activeElement !== target) {
    throw new Error(
      `${shift ? 'Shift+Tab' : 'Tab'} did not reach ${describeElement(target)} in ${String(max)} presses; focus is on ${describeElement(document.activeElement)}`,
    )
  }
}
