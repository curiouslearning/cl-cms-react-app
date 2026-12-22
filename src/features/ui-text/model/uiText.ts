import type { UiText, UiTextState, UiTextStrings } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-chip'

/** The parent app's strings are written in English first; every other language translates them (Git Issue #43). */
export const SOURCE_LANGUAGE = 'en'

/** English has no strings yet: an editor imports them; a contributor, who can't, is told who does (Git Issue 150). */
export function noUiText(editable: boolean): string {
  return editable
    ? 'No UI text yet. Import the parent app’s English file (en.json) to add its strings.'
    : 'No UI text yet. An editor imports the parent app’s English file (en.json) to add its strings.'
}

/** No English strings yet, for a translation or the audit: the same rule (Git Issue 150). */
export function noEnglishUiText(editable: boolean): string {
  return editable
    ? 'No English UI text yet. Choose English and import the parent app’s English file first.'
    : 'No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here.'
}

/** One app key on the page: its English string and, in another language, its translation. */
export interface UiTextRow {
  readonly uiKey: string
  readonly english: UiText
  /** The string in the chosen language: the English itself on the English page; `null` when not translated yet. */
  readonly own: UiText | null
}

/** The English strings in their order, each with the chosen language's translation. */
export function rowsOf(english: readonly UiText[], own: readonly UiText[]): UiTextRow[] {
  const byKey = new Map(own.map((t) => [t.uiKey, t]))
  return english.map((e) => ({ uiKey: e.uiKey, english: e, own: byKey.get(e.uiKey) ?? null }))
}

/** A translation's state on the page (piece 2): missing (not translated yet), or the API's draft, out of date or approved. */
export type RowState = 'missing' | UiTextState

export const ROW_STATES: readonly RowState[] = ['missing', 'draft', 'outOfDate', 'approved']

export const STATE_LABEL: Readonly<Record<RowState, string>> = { missing: 'Missing', draft: 'Draft', outOfDate: 'Out of date', approved: 'Approved' }

/** State is never shown by colour alone: the chip says it too. */
export const STATE_TONE: Readonly<Record<RowState, StatusTone>> = { missing: 'grey', draft: 'amber', outOfDate: 'red', approved: 'green' }

/** A translation row's state. */
export const rowState = (row: UiTextRow): RowState => row.own?.state ?? 'missing'

/** What the strings list shows (`?show=`): every string, or the ones in one state. */
export type Show = 'all' | RowState

export const showOf = (value: string | null): Show => ROW_STATES.find((state) => state === value) ?? 'all'

/** Saves `text` as a file, byte for byte, through a temporary object URL. */
export function saveTextFile(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** The `{name}` placeholders the app fills in, each once, in order. */
export function placeholdersOf(text: string): string[] {
  return [...new Set(text.match(/\{\w+\}/g) ?? [])]
}

/** "1 string", "139 strings". */
export const count = (n: number, noun: string) => `${String(n)} ${noun}${n === 1 ? '' : 's'}`

/** The text of a chosen file. */
export function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('Couldn’t read the file'))
    reader.readAsText(file)
  })
}

/**
 * The app's English file (`en.json`) as sent to the import: a JSON object of keys and texts. Whether every key and text
 * is acceptable is the server's to say; this only refuses what isn't such an object at all.
 */
export function parseStrings(json: string): UiTextStrings {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error('This file isn’t JSON. Choose the app’s en.json.')
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('This file isn’t a list of keys and texts like the app’s en.json.')
  }
  return value as UiTextStrings
}
