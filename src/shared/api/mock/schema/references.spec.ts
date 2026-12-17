import type { Definition, DefinitionNode, Field } from '../../types'
import { createDb, type MockDb } from '../db'
import { defaultSeed, seedIds } from '../seed'
import {
  collectReferences,
  fingerprint,
  lookupReference,
  outdatedReferences,
  projectGrapheme,
  projectSound,
  projectWord,
  resolveDocument,
  type PublicUrl,
  type ResolvedState,
} from './references'

const f = (key: string, node: DefinitionNode, required = false): Field => ({ key, required, node })
const def = (fields: Field[], definitions: Definition['definitions'] = {}): Definition => ({
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: { type: 'object', fields },
  definitions,
})

const BASE = 'https://api.example.org'
const absolute: PublicUrl = (path) => `${BASE}${path}`

const C = seedIds.grapheme('c')
const C_SOUND = seedIds.sound('c')
const A_SOUND = seedIds.sound('a')
const T_SOUND = seedIds.sound('t')
const CAT = seedIds.word('cat')
const SW_GRAPHEME = '10000000-0000-4000-8000-000000000999'
const SW_SOUND = '30000000-0000-4000-8000-000000000999'
const MISSING = '10000000-0000-4000-8000-000000000998'

/** The seed plus a Swahili grapheme with a sound, an image on `c` and a recording on its sound. */
function db(): MockDb {
  const d = createDb(defaultSeed())
  const stamp = '2026-10-01T00:00:00.000Z'
  d.graphemes.push({ id: SW_GRAPHEME, languageCode: 'sw', text: 'ny', notes: '', image: null, createdAt: stamp, updatedAt: stamp })
  d.sounds.push({ id: SW_SOUND, graphemeId: SW_GRAPHEME, phonemeId: seedIds.phoneme('n'), audio: null, sortOrder: 0, createdAt: stamp, updatedAt: stamp })
  const c = d.graphemes.find((g) => g.id === C)
  if (c) c.image = { dataUrl: 'data:image/png;base64,AA==', type: 'image/png' }
  const sound = d.sounds.find((s) => s.id === C_SOUND)
  if (sound) sound.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
  return d
}

/** A level definition shaped like FTM 3.0.0 (contract §11): stones, a prompt with text and a recording. */
const levels = def([f('Levels', { type: 'array', items: { type: 'ref', definition: 'level' } }, true)], {
  level: {
    type: 'object',
    fields: [
      f('prompt', { type: 'object', fields: [f('PromptText', { type: 'reference', to: ['grapheme', 'word'] }), f('PromptAudio', { type: 'reference', to: ['sound'] })] }),
      f('stones', { type: 'array', items: { type: 'object', fields: [f('StoneText', { type: 'reference', to: ['grapheme'] })] } }),
    ],
  },
})

const levelData = {
  Levels: [
    {
      prompt: { PromptText: { type: 'word', id: CAT }, PromptAudio: { type: 'sound', id: C_SOUND } },
      stones: [{ StoneText: { type: 'grapheme', id: C } }, { StoneText: { type: 'grapheme', id: seedIds.grapheme('a') } }],
    },
  ],
}

describe('references (contract §2.8, §6, §9)', () => {
  describe('collecting references from a document', () => {
    it('walks the definition and the document together, with real keys and indexes, following refs', () => {
      expect(collectReferences(levels, levelData)).toEqual([
        { path: '/Levels/0/prompt/PromptText', type: 'word', id: CAT },
        { path: '/Levels/0/prompt/PromptAudio', type: 'sound', id: C_SOUND },
        { path: '/Levels/0/stones/0/StoneText', type: 'grapheme', id: C },
        { path: '/Levels/0/stones/1/StoneText', type: 'grapheme', id: seedIds.grapheme('a') },
      ])
    })

    it('uses a map’s named fields and its values node, escapes keys, and ignores what is not a reference', () => {
      const d = def([
        f('audios', { type: 'map', values: { type: 'reference', to: ['sound'] }, fields: [f('a/b~c', { type: 'string' })] }),
        f('free', { type: 'string', pickFrom: ['grapheme'] }),
        f('raw', { type: 'raw', schema: { type: 'object' } }),
        f('wrongKind', { type: 'reference', to: ['word'] }),
      ])
      const data = {
        audios: { 'a/b~c': 'text', 'Select your player': { type: 'sound', id: C_SOUND } },
        free: C,
        raw: { type: 'grapheme', id: C },
        wrongKind: { type: 'grapheme', id: C },
      }
      expect(collectReferences(d, data)).toEqual([{ path: '/audios/Select your player', type: 'sound', id: C_SOUND }])
      expect(collectReferences(def([f('x~/y', { type: 'reference', to: ['grapheme'] })]), { 'x~/y': { type: 'grapheme', id: C } })).toEqual([
        { path: '/x~0~1y', type: 'grapheme', id: C },
      ])
    })
  })

  describe('public projections', () => {
    it('projects a grapheme with its image and its sounds in sort order, leaving out editor-only fields (§6.1)', () => {
      const d = db()
      const g = d.graphemes.find((x) => x.id === C)
      expect(g && projectGrapheme(d, g, absolute)).toEqual({
        type: 'grapheme',
        id: C,
        text: 'c',
        imageUrl: `${BASE}/api/public/graphemes/${C}/image`,
        sounds: [{ id: C_SOUND, phoneme: { label: '/k/', ipa: 'k' }, audioUrl: `${BASE}/api/public/graphemes/${C}/sounds/${C_SOUND}/audio` }],
      })
    })

    it('projects a word with its segments in word order, and null URLs without files (§6.2)', () => {
      const d = db()
      const w = d.words.find((x) => x.id === CAT)
      const projection = w && projectWord(d, w, absolute)
      expect(projection).toMatchObject({ type: 'word', id: CAT, text: 'cat', audioUrl: null })
      expect(projection?.segments.map((s) => [s.grapheme.text, s.sound.id, s.sound.audioUrl === null])).toEqual([
        ['c', C_SOUND, false],
        ['a', A_SOUND, true],
        ['t', T_SOUND, true],
      ])
    })

    it('projects a sound with its grapheme’s id and text (§6.3)', () => {
      const d = db()
      const s = d.sounds.find((x) => x.id === C_SOUND)
      const g = d.graphemes.find((x) => x.id === C)
      expect(s && g && projectSound(d, s, g, absolute)).toEqual({
        type: 'sound',
        id: C_SOUND,
        phoneme: { label: '/k/', ipa: 'k' },
        audioUrl: `${BASE}/api/public/graphemes/${C}/sounds/${C_SOUND}/audio`,
        grapheme: { id: C, text: 'c' },
      })
    })

    it('tells a missing target from one in another language; a sound’s language is its grapheme’s (§6.5)', () => {
      const d = db()
      expect(lookupReference(d, { type: 'grapheme', id: MISSING }, 'en', absolute)).toEqual({ status: 'missing' })
      expect(lookupReference(d, { type: 'grapheme', id: SW_GRAPHEME }, 'en', absolute)).toEqual({ status: 'wrong-language' })
      expect(lookupReference(d, { type: 'sound', id: SW_SOUND }, 'en', absolute)).toEqual({ status: 'wrong-language' })
      expect(lookupReference(d, { type: 'sound', id: SW_SOUND }, 'sw', absolute)).toMatchObject({ status: 'ok' })
      expect(lookupReference(d, { type: 'word', id: MISSING }, 'en', absolute)).toEqual({ status: 'missing' })
    })

    it('fingerprints a projection without the URL base, and changes it when the published object changes', () => {
      const d = db()
      const before = fingerprint(d, { type: 'sound', id: C_SOUND }, 'en')
      expect(before).toContain(`"audioUrl":"/api/public/graphemes/${C}/sounds/${C_SOUND}/audio"`)
      expect(before).not.toContain(BASE)
      const g = d.graphemes.find((x) => x.id === C)
      if (g) g.text = 'C'
      expect(fingerprint(d, { type: 'sound', id: C_SOUND }, 'en')).not.toBe(before)
      expect(fingerprint(d, { type: 'grapheme', id: MISSING }, 'en')).toBeNull()
    })
  })

  describe('resolving on save (§6.5)', () => {
    it('replaces each reference with its projection, keeps the authoring document, and records fingerprints', () => {
      const d = db()
      const data = structuredClone(levelData)
      const result = resolveDocument(d, levels, data, 'en', absolute)
      expect(data).toEqual(levelData)
      if (!result.ok) throw new Error('expected a resolution')
      expect(result.resolved).toMatchObject({
        Levels: [
          {
            prompt: { PromptText: { type: 'word', text: 'cat' }, PromptAudio: { type: 'sound', grapheme: { text: 'c' } } },
            stones: [{ StoneText: { type: 'grapheme', text: 'c', imageUrl: `${BASE}/api/public/graphemes/${C}/image` } }, { StoneText: { text: 'a', imageUrl: null } }],
          },
        ],
      })
      expect(result.references.map((r) => [r.path, r.fingerprint === fingerprint(d, r, 'en')])).toEqual([
        ['/Levels/0/prompt/PromptText', true],
        ['/Levels/0/prompt/PromptAudio', true],
        ['/Levels/0/stones/0/StoneText', true],
        ['/Levels/0/stones/1/StoneText', true],
      ])
    })

    it('stores no resolved document for a document without references', () => {
      expect(resolveDocument(db(), levels, { Levels: [] }, 'en', absolute)).toEqual({ ok: true, resolved: null, references: [] })
    })

    it('refuses missing targets and targets of another language, one issue per reference path', () => {
      const data = { Levels: [{ prompt: { PromptAudio: { type: 'sound', id: SW_SOUND } }, stones: [{ StoneText: { type: 'grapheme', id: MISSING } }] }] }
      const result = resolveDocument(db(), levels, data, 'en', absolute)
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.issues.map((i) => [i.path, i.code])).toEqual([
        ['/Levels/0/prompt/PromptAudio', 'REFERENCE_WRONG_LANGUAGE'],
        ['/Levels/0/stones/0/StoneText', 'REFERENCE_NOT_FOUND'],
      ])
      expect(result.issues[1]?.message).toContain(MISSING)
    })
  })

  describe('outdated references (§9)', () => {
    const SAVED = '2026-10-20T10:00:00.000Z'

    function saved(d: MockDb): ResolvedState {
      const result = resolveDocument(d, levels, levelData, 'en', absolute)
      if (!result.ok) throw new Error('expected a resolution')
      return { definition: levels, data: levelData, langCode: 'en', references: result.references, resolvedAt: SAVED, updatedAt: SAVED }
    }

    it('reports nothing right after a save, also when the public base changes', () => {
      const d = db()
      const state = saved(d)
      expect(outdatedReferences(d, state)).toEqual([])
      const other = resolveDocument(d, levels, levelData, 'en', (p) => `https://other.example.org${p}`)
      if (!other.ok) throw new Error('expected a resolution')
      expect(other.references).toEqual(state.references)
    })

    it('reports changed projections: a recording removed, a phoneme relabelled (through words and graphemes using it)', () => {
      const d = db()
      const state = saved(d)
      const sound = d.sounds.find((s) => s.id === C_SOUND)
      if (sound) sound.audio = null
      expect(outdatedReferences(d, state).map((r) => [r.path, r.reason])).toEqual([
        ['/Levels/0/prompt/PromptText', 'changed'],
        ['/Levels/0/prompt/PromptAudio', 'changed'],
        ['/Levels/0/stones/0/StoneText', 'changed'],
      ])
      const d2 = db()
      const state2 = saved(d2)
      const a = d2.phonemes.find((p) => p.id === seedIds.phoneme('a'))
      if (a) a.label = '/æ/'
      expect(outdatedReferences(d2, state2).map((r) => r.path)).toEqual(['/Levels/0/prompt/PromptText', '/Levels/0/stones/1/StoneText'])
    })

    it('reports missing targets and targets moved to another language', () => {
      const d = db()
      const state = saved(d)
      d.words = d.words.filter((w) => w.id !== CAT)
      const c = d.graphemes.find((g) => g.id === C)
      if (c) Object.assign(c, { languageCode: 'sw' })
      expect(outdatedReferences(d, state)).toEqual([
        { path: '/Levels/0/prompt/PromptText', type: 'word', id: CAT, reason: 'missing' },
        { path: '/Levels/0/prompt/PromptAudio', type: 'sound', id: C_SOUND, reason: 'wrong-language' },
        { path: '/Levels/0/stones/0/StoneText', type: 'grapheme', id: C, reason: 'wrong-language' },
      ])
    })

    it('reports every reference as snapshot-stale when the snapshot is older than the last edit, or missing', () => {
      const d = db()
      const state = saved(d)
      const stale = outdatedReferences(d, { ...state, updatedAt: '2026-10-21T00:00:00.000Z' })
      expect(stale.map((r) => r.reason)).toEqual(['snapshot-stale', 'snapshot-stale', 'snapshot-stale', 'snapshot-stale'])
      expect(outdatedReferences(d, { ...state, references: [], resolvedAt: null }).map((r) => [r.path, r.reason])).toEqual([
        ['/Levels/0/prompt/PromptText', 'snapshot-stale'],
        ['/Levels/0/prompt/PromptAudio', 'snapshot-stale'],
        ['/Levels/0/stones/0/StoneText', 'snapshot-stale'],
        ['/Levels/0/stones/1/StoneText', 'snapshot-stale'],
      ])
    })

    it('gives a gone or moved target its own reason before snapshot-stale (contract v5.1 §9)', () => {
      const d = db()
      const state = saved(d)
      d.words = d.words.filter((w) => w.id !== CAT)
      const c = d.graphemes.find((g) => g.id === C)
      if (c) Object.assign(c, { languageCode: 'sw' })
      expect(outdatedReferences(d, { ...state, resolvedAt: null }).map((r) => r.reason)).toEqual(['missing', 'wrong-language', 'wrong-language', 'snapshot-stale'])
    })

    it('reports nothing for a legacy content without a definition, or a document without references', () => {
      const d = db()
      expect(outdatedReferences(d, { definition: null, data: levelData, langCode: 'en', references: [], resolvedAt: null, updatedAt: 'x' })).toEqual([])
      expect(outdatedReferences(d, { definition: levels, data: { Levels: [] }, langCode: 'en', references: [], resolvedAt: null, updatedAt: 'x' })).toEqual([])
    })
  })

  describe('syllables and sentences (Git Issue 114; the API’s spec 114, contract §3)', () => {
    const phrases = def([f('Beat', { type: 'reference', to: ['syllable'] }), f('Line', { type: 'reference', to: ['syllable', 'sentence'] })])
    const ids = (d: MockDb) => {
      const syllable = d.syllables.find((s) => s.text === 'ca')
      const sentence = d.sentences.find((s) => s.text === 'The cat sat.')
      if (!syllable || !sentence) throw new Error('no seed')
      return { syllable, sentence }
    }

    it('collects them and resolves each to { type, id, text, audioUrl }, with the public audio URL when recorded', () => {
      const d = db()
      const { syllable, sentence } = ids(d)
      sentence.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
      const data = { Beat: { type: 'syllable', id: syllable.id }, Line: { type: 'sentence', id: sentence.id } }
      expect(collectReferences(phrases, data)).toEqual([
        { path: '/Beat', type: 'syllable', id: syllable.id },
        { path: '/Line', type: 'sentence', id: sentence.id },
      ])
      const resolution = resolveDocument(d, phrases, data, 'en', absolute)
      if (!resolution.ok) throw new Error('expected a resolution')
      expect(resolution.resolved).toEqual({
        Beat: { type: 'syllable', id: syllable.id, text: 'ca', audioUrl: null },
        Line: { type: 'sentence', id: sentence.id, text: 'The cat sat.', audioUrl: `${BASE}/api/public/sentences/${sentence.id}/audio` },
      })
      expect(fingerprint(d, { type: 'sentence', id: sentence.id }, 'en')).toBe(
        `{"audioUrl":"/api/public/sentences/${sentence.id}/audio","id":"${sentence.id}","text":"The cat sat.","type":"sentence"}`,
      )
    })

    it('refuses a missing one and one of another language', () => {
      const d = db()
      const { syllable } = ids(d)
      expect(lookupReference(d, { type: 'sentence', id: MISSING }, 'en', absolute)).toEqual({ status: 'missing' })
      expect(lookupReference(d, { type: 'syllable', id: syllable.id }, 'sw', absolute)).toEqual({ status: 'wrong-language' })
      const resolution = resolveDocument(d, phrases, { Line: { type: 'syllable', id: MISSING } }, 'en', absolute)
      expect(resolution.ok ? [] : resolution.issues.map((i) => [i.path, i.code])).toEqual([['/Line', 'REFERENCE_NOT_FOUND']])
    })

    it('flags a changed sentence as outdated, and a recording added to a syllable', () => {
      const d = db()
      const { syllable, sentence } = ids(d)
      const data = { Beat: { type: 'syllable', id: syllable.id }, Line: { type: 'sentence', id: sentence.id } }
      const resolution = resolveDocument(d, phrases, data, 'en', absolute)
      if (!resolution.ok) throw new Error('expected a resolution')
      const state: ResolvedState = { definition: phrases, data, langCode: 'en', references: resolution.references, resolvedAt: 'x', updatedAt: 'x' }
      expect(outdatedReferences(d, state)).toEqual([])
      sentence.text = 'The cat sat down.'
      syllable.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
      expect(outdatedReferences(d, state)).toEqual([
        { path: '/Beat', type: 'syllable', id: syllable.id, reason: 'changed' },
        { path: '/Line', type: 'sentence', id: sentence.id, reason: 'changed' },
      ])
    })
  })
})
