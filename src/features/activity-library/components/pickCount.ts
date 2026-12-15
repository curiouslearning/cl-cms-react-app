import { createContext, type MouseEvent } from 'react'

/**
 * Whether the person has just picked a node in the tree and no detail has answered it yet. The page sets it on a
 * pick; the first detail heading or failure mounted after it takes it (`take()` answers `true` once, then `false`).
 * A heading that takes it gets focus, so a screen reader hears the new details and a keyboard user starts there; a
 * failure takes it and leaves focus on the picked link. A pick read from the address on first load is not one: focus
 * stays where the browser put it. `mark()` sets it: the tree's links and the "Check <language>" link (Git Issue #75) call
 * it on a plain click.
 */
export interface PendingPick {
  readonly take: () => boolean
  readonly mark: () => void
}

export const PendingPickContext = createContext<PendingPick>({ take: () => false, mark: () => undefined })

/** A plain left click, which follows the link here (not a click that opens a new tab or window). */
export const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
