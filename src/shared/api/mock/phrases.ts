import type { SentencesApi, SyllablesApi } from '../CmsApi'
import type { Sentence, Syllable } from '../types'
import { assetKey } from './assetKeys'
import { keepServed, recordAudio, uploadedNow } from './audioVersions'
import { newUuid, type MockDb, type SentenceRecord, type SyllableRecord } from './db'
import { checkGloss, conflict, listLanguage, requireLanguage, requireText, withUpload } from './lexicon'
import { badRequest, notFound, type MockRuntime } from './runtime'
import { refuseIfReferenced, usagesOf } from './usages'

/**
 * Syllables and sentences in memory, with the rules of the language library contract §4 and §5: 400 for a missing or
 * unknown language and for text outside its length, 404, 409 for a text the language already has, editors only for
 * writes, files as in `lexicon.ts`. Content schemas reference both (Git Issue 114): `usages` lists the live content
 * versions that do, and a delete is refused with 409 `REFERENCED` while any does.
 */

const MAX_SYLLABLE = 100
const MAX_SENTENCE = 500

function lengthChecked(text: string, what: string, max: number): string {
  const trimmed = requireText(text, what)
  if (trimmed.length > max) throw badRequest(`${what} must be at most ${String(max)} characters`)
  return trimmed
}

const byText = (a: { readonly text: string }, b: { readonly text: string }) => a.text.localeCompare(b.text)

function toSyllable(db: MockDb, s: SyllableRecord): Syllable {
  return {
    id: s.id,
    key: assetKey(db, 'syllable', s.id, s.languageCode, s.text),
    languageCode: s.languageCode,
    text: s.text,
    hasAudio: s.audio !== null,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }
}

function toSentence(db: MockDb, s: SentenceRecord): Sentence {
  return {
    id: s.id,
    key: assetKey(db, 'sentence', s.id, s.languageCode, s.text),
    languageCode: s.languageCode,
    text: s.text,
    gloss: s.gloss,
    hasAudio: s.audio !== null,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }
}

function findSyllable(db: MockDb, id: string): SyllableRecord {
  const record = db.syllables.find((s) => s.id === id)
  if (!record) throw notFound('Syllable not found')
  return record
}

function findSentence(db: MockDb, id: string): SentenceRecord {
  const record = db.sentences.find((s) => s.id === id)
  if (!record) throw notFound('Sentence not found')
  return record
}

export function mockSyllables(rt: MockRuntime): SyllablesApi {
  const unique = (languageCode: string, text: string, except?: string) => {
    if (rt.db.syllables.some((s) => s.languageCode === languageCode && s.text === text && s.id !== except)) {
      throw conflict(`Syllable "${text}" already exists in this language`)
    }
  }
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        return rt.db.syllables.filter((s) => s.languageCode === code).sort(byText).map((s) => toSyllable(rt.db, s))
      }),
    get: (id) => rt.call('signed-in', () => toSyllable(rt.db, findSyllable(rt.db, id))),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const text = lengthChecked(input.text, 'Text', MAX_SYLLABLE)
        unique(languageCode, text)
        const now = rt.nowIso()
        const record: SyllableRecord = { id: newUuid(rt.db), languageCode, text, audio: null, createdAt: now, updatedAt: now }
        rt.db.syllables.push(record)
        return toSyllable(rt.db, record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findSyllable(rt.db, id)
        if (patch.text !== undefined) {
          const text = lengthChecked(patch.text, 'Text', MAX_SYLLABLE)
          unique(record.languageCode, text, id)
          record.text = text
        }
        record.updatedAt = rt.nowIso()
        return toSyllable(rt.db, record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        findSyllable(rt.db, id)
        refuseIfReferenced(rt.db, [{ type: 'syllable', id }], 'This syllable')
        rt.db.syllables = rt.db.syllables.filter((s) => s.id !== id)
      }),
    usages: (id) =>
      rt.call('signed-in', () => {
        findSyllable(rt.db, id)
        return usagesOf(rt.db, [{ type: 'syllable', id }])
      }),
    uploadAudio: (id, file, note) =>
      withUpload(rt, file, 'audio', (stored) => {
        const record = findSyllable(rt.db, id)
        recordAudio(rt.db, { assetId: id, assetType: 'syllable', soundId: null }, record.audio, stored, uploadedNow(rt, note))
        record.audio = stored
        record.updatedAt = rt.nowIso()
        return toSyllable(rt.db, record)
      }),
    removeAudio: (id) =>
      rt.call('editor', () => {
        const record = findSyllable(rt.db, id)
        // Contract §4: 204 also when there is none.
        keepServed(rt.db, { assetId: id, assetType: 'syllable', soundId: null }, record.audio)
        record.audio = null
        record.updatedAt = rt.nowIso()
      }),
    audioUrl: (id) => rt.db.syllables.find((s) => s.id === id)?.audio?.dataUrl ?? '',
  }
}

export function mockSentences(rt: MockRuntime): SentencesApi {
  const unique = (languageCode: string, text: string, except?: string) => {
    if (rt.db.sentences.some((s) => s.languageCode === languageCode && s.text === text && s.id !== except)) {
      throw conflict(`Sentence "${text}" already exists in this language`)
    }
  }
  return {
    list: (languageCode) =>
      rt.call('signed-in', () => {
        const code = listLanguage(languageCode)
        return rt.db.sentences.filter((s) => s.languageCode === code).sort(byText).map((s) => toSentence(rt.db, s))
      }),
    get: (id) => rt.call('signed-in', () => toSentence(rt.db, findSentence(rt.db, id))),
    create: (input) =>
      rt.call('editor', () => {
        const languageCode = requireLanguage(rt.db, input.languageCode)
        const text = lengthChecked(input.text, 'Text', MAX_SENTENCE)
        const gloss = checkGloss(input.gloss)
        unique(languageCode, text)
        const now = rt.nowIso()
        const record: SentenceRecord = { id: newUuid(rt.db), languageCode, text, gloss, audio: null, createdAt: now, updatedAt: now }
        rt.db.sentences.push(record)
        return toSentence(rt.db, record)
      }),
    update: (id, patch) =>
      rt.call('editor', () => {
        const record = findSentence(rt.db, id)
        if (patch.text !== undefined) {
          const text = lengthChecked(patch.text, 'Text', MAX_SENTENCE)
          unique(record.languageCode, text, id)
          record.text = text
        }
        if (patch.gloss !== undefined) record.gloss = checkGloss(patch.gloss)
        record.updatedAt = rt.nowIso()
        return toSentence(rt.db, record)
      }),
    remove: (id) =>
      rt.call('editor', () => {
        findSentence(rt.db, id)
        refuseIfReferenced(rt.db, [{ type: 'sentence', id }], 'This sentence')
        rt.db.sentences = rt.db.sentences.filter((s) => s.id !== id)
      }),
    usages: (id) =>
      rt.call('signed-in', () => {
        findSentence(rt.db, id)
        return usagesOf(rt.db, [{ type: 'sentence', id }])
      }),
    uploadAudio: (id, file, note) =>
      withUpload(rt, file, 'audio', (stored) => {
        const record = findSentence(rt.db, id)
        recordAudio(rt.db, { assetId: id, assetType: 'sentence', soundId: null }, record.audio, stored, uploadedNow(rt, note))
        record.audio = stored
        record.updatedAt = rt.nowIso()
        return toSentence(rt.db, record)
      }),
    removeAudio: (id) =>
      rt.call('editor', () => {
        const record = findSentence(rt.db, id)
        keepServed(rt.db, { assetId: id, assetType: 'sentence', soundId: null }, record.audio)
        record.audio = null
        record.updatedAt = rt.nowIso()
      }),
    audioUrl: (id) => rt.db.sentences.find((s) => s.id === id)?.audio?.dataUrl ?? '',
  }
}

