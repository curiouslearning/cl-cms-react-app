/**
 * Hides an element visually while keeping it for assistive technology: 1 px by 1 px, clipped, on one line. The sizes
 * are strings because in MUI `sx` a number from 0 to 1 is a fraction: `1` would make the element as wide as its
 * containing block, often the whole page, and the page would scroll sideways (Git Issue 150).
 */
export const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  p: 0,
  m: -0.125,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const
