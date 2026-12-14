import { createContext } from 'react'

/**
 * How many times the person has picked a node in the tree (0 before the first pick). The page provides it; a detail
 * heading that appears after a pick takes focus, so a screen reader hears the new details and a keyboard user starts
 * there. A pick read from the address on first load is not one: focus stays where the browser put it.
 */
export const PickCountContext = createContext(0)
