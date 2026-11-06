/**
 * Text rules for content typed by people (spec 016): lengths count characters (code points), not UTF-16 units, so an
 * emoji or a letter outside the first plane counts once, as the API counts it; text is sent in Unicode NFC, so the same
 * letter typed two ways is one value.
 */

/** The number of characters (code points) in `text`. */
export const charCount = (text: string): number => Array.from(text).length

/** The first `max` characters of `text`, never cutting a character in two. */
export const truncate = (text: string, max: number): string => {
  const chars = Array.from(text)
  return chars.length <= max ? text : chars.slice(0, max).join('')
}

/** `text` in NFC, trimmed: the form the form fields are checked in and sent in. */
export const clean = (text: string): string => text.normalize('NFC').trim()
