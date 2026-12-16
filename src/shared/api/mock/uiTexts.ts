import type { UiTextsApi } from '../CmsApi'
import type { UiText, UiTextAudit, UiTextAuditLanguage, UiTextImport, UiTextState, UiTextStrings } from '../types'
import { findLanguage, newUuid, type MockDb, type UiTextRecord } from './db'
import { conflict, listLanguage, requireLanguage, withUpload } from './lexicon'
import { badRequest, notFound, type MockRuntime } from './runtime'

/**
 * UI text of the parent app in memory (Git Issue #43), with the API's rules: English is the source; a translation
 * needs its key in English and keeps the English placeholders, and records the English it was made from; a key is
 * unique per language; an English string with translations can't be deleted; texts are kept exactly (spaces too); an
 * import adds and updates English strings in the file's order and keeps the ones the file lacks. Piece 2: a new or
 * reworded translation is a draft, an editor approves it, it is out of date once the English changes; the audit and a
 * language's file for the app.
 */

const SOURCE = 'en'
const KEY = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/
const MAX_KEY = 200
const MAX_TEXT = 1000
const MAX_IMPORT = 2000
const PLACEHOLDER = /\{\w+\}/g

function checkKey(uiKey: string, where = 'uiKey'): string {
  if (!KEY.test(uiKey) || uiKey.length > MAX_KEY) throw badRequest(`${where}: a key is dot-separated parts of letters, digits, _ and -`)
  return uiKey
}

function checkText(text: unknown, where = 'text'): string {
  if (typeof text !== 'string') throw badRequest(`${where}: text must be a string`)
  if (text.trim() === '') throw badRequest(`${where}: Text is required`)
  if (text.length > MAX_TEXT) throw badRequest(`${where}: text must be at most ${String(MAX_TEXT)} characters`)
  return text
}

function checkPlaceholders(text: string, source: string): void {
  const own = new Set(text.match(PLACEHOLDER) ?? [])
  const wanted = new Set(source.match(PLACEHOLDER) ?? [])
  const lost = [...wanted].filter((p) => !own.has(p))
  const extra = [...own].filter((p) => !wanted.has(p))
  if (lost.length === 0 && extra.length === 0) return
  const problems = [...(lost.length ? [`it must keep ${lost.join(', ')}`] : []), ...(extra.length ? [`${extra.join(', ')} isn't in the English`] : [])]
  throw badRequest(`The translation doesn't match the English placeholders: ${problems.join('; ')}`)
}

const keyOf = (languageCode: string, uiKey: string) =>
  `${languageCode}.ui_text.${uiKey.toLowerCase().replace(/\./g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '').slice(0, 60)}`

const byPosition = (a: UiTextRecord, b: UiTextRecord) =>
  (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || (a.uiKey < b.uiKey ? -1 : a.uiKey > b.uiKey ? 1 : 0)

const sourceOf = (db: MockDb, uiKey: string) => db.uiTexts.find((t) => t.languageCode === SOURCE && t.uiKey === uiKey)

/** A translation's state against the English as it is now: out of date wins, then approved or a draft. */
function stateOf(db: MockDb, t: UiTextRecord): UiTextState | null {
  if (t.languageCode === SOURCE) return null
  const english = sourceOf(db, t.uiKey)?.text
  if (english === undefined || t.sourceText !== english) return 'outOfDate'
  return t.approvedAt === null ? 'draft' : 'approved'
}

const englishInOrder = (db: MockDb) => db.uiTexts.filter((t) => t.languageCode === SOURCE).sort(byPosition)

function toUiText(db: MockDb, t: UiTextRecord): UiText {
  return {
    id: t.id,
    key: keyOf(t.languageCode, t.uiKey),
    uiKey: t.uiKey,
    languageCode: t.languageCode,
    text: t.text,
    sourceText: t.sourceText,
    state: stateOf(db, t),
    approvedAt: t.approvedAt,
    approvedBy: t.approvedBy,
    hasAudio: t.audio !== null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }
}

function findUiText(db: MockDb, id: string): UiTextRecord {
  const record = db.uiTexts.find((t) => t.id === id)
  if (!record) throw notFound('UI text not found')
  return record
}

function checkFile(strings: UiTextStrings): [string, string][] {
  if (typeof strings !== 'object' || strings === null || Array.isArray(strings)) throw badRequest('strings: the file must be an object of keys and texts')
  const entries = Object.entries(strings)
  if (entries.length === 0) throw badRequest('strings: The file has no strings')
  if (entries.length > MAX_IMPORT) throw badRequest(`strings: The file has more than ${String(MAX_IMPORT)} strings`)
  return entries.map(([uiKey, text]) => [checkKey(uiKey, `strings.${uiKey}`), checkText(text, `strings.${uiKey}`)])
}

/** What an import of `entries` would do, and the positions it gives (the file's order, then the strings it lacks). */
function planImport(db: MockDb, entries: readonly [string, string][]) {
  const current = db.uiTexts.filter((t) => t.languageCode === SOURCE)
  const byKey = new Map(current.map((t) => [t.uiKey, t]))
  const added: UiTextImport['added'][number][] = []
  const changed: UiTextImport['changed'][number][] = []
  let unchanged = 0
  entries.forEach(([uiKey, text]) => {
    const row = byKey.get(uiKey)
    if (!row) added.push({ uiKey, text })
    else if (row.text !== text) changed.push({ uiKey, from: row.text, to: text })
    else unchanged += 1
  })
  const inFile = new Set(entries.map(([uiKey]) => uiKey))
  const rest = current.filter((t) => !inFile.has(t.uiKey)).sort(byPosition)
  const notInFile = rest.map((t) => ({ uiKey: t.uiKey, text: t.text }))
  const report: UiTextImport = { languageCode: SOURCE, total: entries.length, added, changed, unchanged, notInFile, applied: false }
  return { report, rest }
}

/** The UI text audit (Git Issue #43; Git Issue #111 reads it too): every language but English and retired ones, in code order. */
export function uiTextAudit(db: MockDb): UiTextAudit {
  const english = englishInOrder(db)
  const languages = db.languages
    .filter((l) => l.code !== SOURCE && l.status !== 'retired')
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
  return {
    sourceLanguage: SOURCE,
    total: english.length,
    languages: languages.map((language): UiTextAuditLanguage => {
      const own = new Map(db.uiTexts.filter((t) => t.languageCode === language.code).map((t) => [t.uiKey, t]))
      const counts = { missing: 0, draft: 0, outOfDate: 0, approved: 0 }
      const keys = { missing: [] as string[], draft: [] as string[], outOfDate: [] as string[] }
      english.forEach((source) => {
        const translation = own.get(source.uiKey)
        const state = translation ? (stateOf(db, translation) ?? 'draft') : 'missing'
        counts[state] += 1
        if (state !== 'approved') keys[state].push(source.uiKey)
      })
      return { languageCode: language.code, displayName: language.displayName, counts, keys }
    }),
  }
}

export function mockUiTexts(rt: MockRuntime): UiTextsApi {
  const requireSourceLanguage = () => {
    if (!findLanguage(rt.db, SOURCE)) throw badRequest(`Add the language "${SOURCE}" before importing its UI text`)
  }
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        const rank = new Map(englishInOrder(rt.db).map((t, index) => [t.uiKey, index]))
        const rankOf = (t: UiTextRecord) => rank.get(t.uiKey) ?? Number.MAX_SAFE_INTEGER
        return rt.db.uiTexts
          .filter((t) => t.languageCode === code)
          .sort((a, b) => rankOf(a) - rankOf(b))
          .map((t) => toUiText(rt.db, t))
      }),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const uiKey = checkKey(input.uiKey)
        const text = checkText(input.text)
        let position: number | null = null
        let sourceText: string | null = null
        if (languageCode === SOURCE) {
          position = rt.db.uiTexts.filter((t) => t.languageCode === SOURCE).reduce((last, t) => Math.max(last, t.position ?? -1), -1) + 1
        } else {
          const source = sourceOf(rt.db, uiKey)
          if (!source) throw badRequest(`"${uiKey}" isn't an English string; add or import it in English first`)
          checkPlaceholders(text, source.text)
          sourceText = source.text
        }
        if (rt.db.uiTexts.some((t) => t.languageCode === languageCode && t.uiKey === uiKey)) {
          throw conflict(`"${uiKey}" already has a UI text in "${languageCode}"`)
        }
        const now = rt.nowIso()
        const record: UiTextRecord = { id: newUuid(rt.db), languageCode, uiKey, text, position, sourceText, approvedAt: null, approvedBy: null, audio: null, createdAt: now, updatedAt: now }
        rt.db.uiTexts.push(record)
        return toUiText(rt.db, record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findUiText(rt.db, id)
        if (patch.text === undefined || patch.text === record.text) return toUiText(rt.db, record)
        const text = checkText(patch.text)
        if (record.languageCode !== SOURCE) {
          // A reworded translation is a draft again.
          record.approvedAt = null
          record.approvedBy = null
          const source = sourceOf(rt.db, record.uiKey)
          if (source) {
            checkPlaceholders(text, source.text)
            record.sourceText = source.text
          }
        }
        record.text = text
        record.updatedAt = rt.nowIso()
        return toUiText(rt.db, record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        const record = findUiText(rt.db, id)
        if (record.languageCode === SOURCE) {
          const n = rt.db.uiTexts.filter((t) => t.uiKey === record.uiKey && t.languageCode !== SOURCE).length
          if (n > 0) throw conflict(`"${record.uiKey}" has ${String(n)} translation${n === 1 ? '' : 's'}; delete ${n === 1 ? 'it' : 'them'} first`)
        }
        rt.db.uiTexts = rt.db.uiTexts.filter((t) => t.id !== id)
      }),
    uploadAudio: (id, file) =>
      withUpload(rt, file, 'audio', (stored) => {
        const record = findUiText(rt.db, id)
        record.audio = stored
        record.updatedAt = rt.nowIso()
        return toUiText(rt.db, record)
      }),
    removeAudio: (id) =>
      rt.call('editor', () => {
        const record = findUiText(rt.db, id)
        record.audio = null
        record.updatedAt = rt.nowIso()
      }),
    audioUrl: (id) => rt.db.uiTexts.find((t) => t.id === id)?.audio?.dataUrl ?? '',
    previewImport: (strings) =>
      rt.call('editor', () => {
        const entries = checkFile(strings)
        requireSourceLanguage()
        return planImport(rt.db, entries).report
      }),
    importStrings: (strings) =>
      rt.call('editor', () => {
        const entries = checkFile(strings)
        requireSourceLanguage()
        const { report, rest } = planImport(rt.db, entries)
        const now = rt.nowIso()
        entries.forEach(([uiKey, text], position) => {
          const row = sourceOf(rt.db, uiKey)
          if (!row) {
            rt.db.uiTexts.push({ id: newUuid(rt.db), languageCode: SOURCE, uiKey, text, position, sourceText: null, approvedAt: null, approvedBy: null, audio: null, createdAt: now, updatedAt: now })
            return
          }
          if (row.text !== text) {
            row.text = text
            row.updatedAt = now
          }
          row.position = position
        })
        rest.forEach((row, n) => {
          row.position = entries.length + n
        })
        return { ...report, applied: true }
      }),
    approve: (id) =>
      rt.call('editor', () => {
        const record = findUiText(rt.db, id)
        if (record.languageCode === SOURCE) throw badRequest('English needs no approval: the translations are made from it')
        const source = sourceOf(rt.db, record.uiKey)
        if (!source) throw conflict(`"${record.uiKey}" has no English string to approve it against`)
        checkPlaceholders(record.text, source.text)
        // Approving isn't a change of the text: the update time stays.
        record.approvedAt = rt.nowIso()
        record.approvedBy = rt.actor()
        record.sourceText = source.text
        return toUiText(rt.db, record)
      }),
    audit: () => rt.call('signed-in', () => uiTextAudit(rt.db)),
    exportFile: (languageCode) =>
      rt.call('signed-in', () => {
        if (!findLanguage(rt.db, languageCode)) throw badRequest(`language: Unknown language "${languageCode}"`)
        const english = englishInOrder(rt.db)
        if (english.length === 0) throw conflict("There's no English UI text yet; import the app's English file first")
        const lines = english.map((source) => {
          const translation = languageCode === SOURCE ? undefined : rt.db.uiTexts.find((t) => t.languageCode === languageCode && t.uiKey === source.uiKey)
          const text = translation && stateOf(rt.db, translation) === 'approved' ? translation.text : source.text
          return `  ${JSON.stringify(source.uiKey)}: ${JSON.stringify(text)}`
        })
        return { fileName: `${languageCode}.json`, text: `{\n${lines.join(',\n')}\n}\n` }
      }),
  }
}
