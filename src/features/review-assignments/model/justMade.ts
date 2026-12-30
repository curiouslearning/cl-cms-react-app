/** What the address of a new assignment carries: its title takes the focus the closed form left nowhere. */
export const JUST_MADE = { justMade: true } as const

export const isJustMade = (state: unknown): boolean => typeof state === 'object' && state !== null && 'justMade' in state && state.justMade === true
