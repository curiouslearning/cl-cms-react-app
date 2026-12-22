import { decode } from '../http/decode'
import { definition as definitionDecoder } from '../http/schemaDto'
import type { Definition, DefinitionNode, Field, JsonObject } from '../types'
import type { AppContentRecord, ContentVersionRecord, MockDb, SchemaVersionRecord } from './db'
import ftmDefinitionJson from './fixtures/ftm-definition.json'
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'
import { compileDefinition } from './schema/compile'
import { guardrails } from './schema/guardrails'
import { resolveDocument } from './schema/references'
import { suggestVersion } from './schema/versioning'
import { legacyApp, MOCK_EMAILS, seedIds, WORD_GARDEN_PROBLEMS, WORD_GARDEN_SCHEMA } from './seed'

/**
 * The spec 013 demo apps (research R15), added to the seed so every v5 state can be tried in mock mode:
 *
 * - **FTM references preview**: revision 1 = FTM 2.1.0 (active); revision 2 = 3.0.0 with grapheme, word and sound
 *   references (contract §11's shape), latest and not active. Three contents: one with versions for both (3.0.0
 *   resolving), one with a 2.1.0 version only (it blocks activating 3.0.0), one whose 3.0.0 references are outdated.
 *   The second has an AI client's pending draft for 2.1.0, and an AI client proposed a fourth (Git Issue 120).
 * - **Word Garden (legacy)**: a stored schema that cannot be imported (`needs-import`), and an unversioned content the
 *   previous release edited.
 */

export const PREVIEW_SEED_IDS = {
  app: '40000000-0000-4000-8000-000000000003',
  revision1: '70000000-0000-4000-8000-000000000002',
  revision2: '70000000-0000-4000-8000-000000000003',
  activation: '90000000-0000-4000-8000-000000000002',
  moved: '50000000-0000-4000-8000-000000000002',
  waiting: '50000000-0000-4000-8000-000000000003',
  /** Git Issue 120: the pending draft of `waiting`. */
  waitingDraft: '80000000-0000-4000-8000-000000000199',
  /** Git Issue 120: a proposed document an AI client created (no content yet), and its draft. */
  proposed: '50000000-0000-4000-8000-000000000098',
  proposedDraft: '80000000-0000-4000-8000-000000000198',
  outdated: '50000000-0000-4000-8000-000000000004',
  wordGardenContent: '50000000-0000-4000-8000-000000000005',
} as const

const versionId = (n: number) => `80000000-0000-4000-8000-${String(100 + n).padStart(12, '0')}`

const reference = (to: ('grapheme' | 'word' | 'sound')[], title: string): DefinitionNode => ({ type: 'reference', to, title })

/** FTM 3.0.0: the 2.1.0 definition with StoneText, PromptText and PromptAudio as strict references. */
export function ftm3Definition(): Definition {
  const ftm = decode(definitionDecoder, ftmDefinitionJson)
  const replace = (node: DefinitionNode | undefined, keys: Readonly<Record<string, DefinitionNode>>): DefinitionNode => {
    if (node?.type !== 'object') throw new Error('FTM definitions changed')
    return { ...node, fields: node.fields.map((f: Field) => (keys[f.key] ? { ...f, node: keys[f.key] ?? f.node } : f)) }
  }
  return {
    ...ftm,
    schemaVersion: '3.0.0',
    definitions: {
      ...ftm.definitions,
      prompt: replace(ftm.definitions['prompt'], {
        PromptText: reference(['grapheme', 'word'], 'Prompt text'),
        PromptAudio: reference(['sound'], 'Prompt recording'),
      }),
      stone: replace(ftm.definitions['stone'], { StoneText: reference(['grapheme'], 'Stone text') }),
    },
  }
}

/** The English starter with each letter as a reference: stones and prompts to the grapheme, recordings to its sound. */
function starterWithReferences(): JsonObject {
  const doc = structuredClone(ftmEnglishStarter)
  const grapheme = (text: string) => ({ type: 'grapheme', id: seedIds.grapheme(text) })
  return {
    ...doc,
    Levels: doc.Levels.map((level) => ({
      ...level,
      Puzzles: level.Puzzles.map((puzzle) => ({
        ...puzzle,
        prompt: { ...puzzle.prompt, PromptText: grapheme(puzzle.prompt.PromptText), PromptAudio: { type: 'sound', id: seedIds.sound(puzzle.prompt.PromptText) } },
        targetstones: puzzle.targetstones.map((s) => ({ StoneText: grapheme(s.StoneText) })),
        foilstones: puzzle.foilstones.map((s) => ({ StoneText: grapheme(s.StoneText) })),
      })),
    })),
  }
}

function revision(id: string, appId: string, n: number, definition: Definition, previous: Definition | null, createdAt: string, createdBy: string, source: SchemaVersionRecord['source']): SchemaVersionRecord {
  const { compiled, publicSchema } = compileDefinition(definition)
  return {
    id,
    appId,
    revision: n,
    schemaVersion: definition.schemaVersion,
    source,
    sourceUrl: null,
    createdAt,
    createdBy,
    definition,
    compiled,
    publicSchema,
    warnings: guardrails(definition).warnings,
    versionSuggestion: suggestVersion(previous, definition),
  }
}

/** Adds the demo apps of spec 013 to a seed (which already has the lexicon). */
/** The letters the references preview's documents use (`starterWithReferences`). */
const PREVIEW_LETTERS = ['a', 'c', 'm', 'n', 'p', 't'] as const

/**
 * Git Issue 55: small libraries so a person sees a language version on the references preview. Hindi has the six
 * letters, their phonemes (the English labels, so their keys match) and sounds: a check is ready. Haitian Creole has
 * them without `c`: a check lists the letter and its sound as missing.
 */
function addLanguageVersionDemo(db: MockDb, stamp: string): void {
  const id = (kind: number, n: number) => `a5500000-0000-4000-8${String(kind)}00-${String(n).padStart(12, '0')}`
  let n = 0
  for (const language of ['hi', 'haitian-creole']) {
    for (const letter of PREVIEW_LETTERS) {
      if (language === 'haitian-creole' && letter === 'c') continue
      n += 1
      const label = db.phonemes.find((p) => p.id === seedIds.phoneme(letter))?.label ?? letter
      db.graphemes.push({ id: id(1, n), languageCode: language, text: letter, notes: '', image: null, createdAt: stamp, updatedAt: stamp })
      db.phonemes.push({ id: id(2, n), languageCode: language, label, ipa: null, createdAt: stamp, updatedAt: stamp })
      db.sounds.push({ id: id(3, n), graphemeId: id(1, n), phonemeId: id(2, n), audio: null, sortOrder: 0, createdAt: stamp, updatedAt: stamp })
    }
  }
}

export function addSchemaBuilderDemo(db: MockDb, stamp: (day: number) => string): void {
  addLanguageVersionDemo(db, stamp(25))
  const appId = PREVIEW_SEED_IDS.app
  const v2 = decode(definitionDecoder, ftmDefinitionJson)
  const v3 = ftm3Definition()
  const rev1 = revision(PREVIEW_SEED_IDS.revision1, appId, 1, v2, null, stamp(25), 'system', 'legacy')
  const rev2 = revision(PREVIEW_SEED_IDS.revision2, appId, 2, v3, v2, stamp(27), MOCK_EMAILS.admin, 'builder')
  db.apps.push({
    id: appId,
    name: 'FTM references preview',
    url: 'http://localhost:5720/',
    schema: structuredClone(rev1.compiled),
    schemaVersion: rev1.schemaVersion,
    createdAt: stamp(25),
    updatedAt: stamp(27),
    createdBy: MOCK_EMAILS.admin,
    activeRevision: 1,
    legacyProblems: [],
  })
  db.schemaVersions.push(rev1, rev2)
  db.schemaActivations.push({ id: PREVIEW_SEED_IDS.activation, appId, revision: 1, schemaVersion: '2.1.0', previousRevision: null, activatedAt: stamp(25), activatedBy: 'system' })

  const resolved = resolveDocument(db, v3, starterWithReferences(), 'en', (path) => path)
  if (!resolved.ok) throw new Error('The demo references must resolve')
  let n = 0
  const version = (contentId: string, rev: 1 | 2, overrides: Partial<ContentVersionRecord> = {}): ContentVersionRecord => {
    n += 1
    const base: ContentVersionRecord =
      rev === 1
        ? { id: versionId(n), contentId, schemaRevision: 1, source: 'adopted', basedOnVersionId: null, createdAt: stamp(26), createdBy: MOCK_EMAILS.user, data: structuredClone(ftmEnglishStarter), resolved: null, resolvedAt: null, references: [] }
        : { id: versionId(n), contentId, schemaRevision: 2, source: 'editor', basedOnVersionId: null, createdAt: stamp(28), createdBy: MOCK_EMAILS.user, data: starterWithReferences(), resolved: resolved.resolved, resolvedAt: stamp(28), references: resolved.references }
    return { ...base, ...overrides }
  }
  const content = (id: string, name: string, updatedDay: number): AppContentRecord => ({
    id,
    appId,
    name,
    langCode: 'en',
    schemaVersion: '2.1.0',
    data: structuredClone(ftmEnglishStarter),
    createdAt: stamp(26),
    updatedAt: stamp(updatedDay),
    createdBy: MOCK_EMAILS.user,
    updatedBy: MOCK_EMAILS.user,
    previousReleaseEdit: false,
  })
  db.appContents.push(
    content(PREVIEW_SEED_IDS.moved, 'English – ready for 3.0.0', 28),
    content(PREVIEW_SEED_IDS.waiting, 'English – waiting for 3.0.0', 26),
    content(PREVIEW_SEED_IDS.outdated, 'English – outdated letters', 28),
  )
  const moved1 = version(PREVIEW_SEED_IDS.moved, 1)
  const outdated1 = version(PREVIEW_SEED_IDS.outdated, 1)
  db.contentVersions.push(
    moved1,
    version(PREVIEW_SEED_IDS.moved, 2, { basedOnVersionId: moved1.id }),
    version(PREVIEW_SEED_IDS.waiting, 1),
    outdated1,
    // Resolved before the letter "c" got its current sound: its fingerprints no longer match (`changed`).
    version(PREVIEW_SEED_IDS.outdated, 2, {
      basedOnVersionId: outdated1.id,
      references: resolved.references.map((r) => (r.id === seedIds.grapheme('c') || r.id === seedIds.sound('c') ? { ...r, fingerprint: 'resolved-before-a-change' } : r)),
    }),
  )
  // Git Issue 120: an AI client's pending draft (written with the editor's token) for the served revision: not live.
  db.contentDrafts.push(
    {
      ...version(PREVIEW_SEED_IDS.waiting, 1, {
        id: PREVIEW_SEED_IDS.waitingDraft,
        source: 'editor',
        createdAt: stamp(29),
        data: { ...structuredClone(ftmEnglishStarter), title: 'Feed the Monster (AI suggestion)' },
      }),
      status: 'pending',
    },
    // A document an AI client proposed: its draft alone until an editor accepts it.
    {
      ...version(PREVIEW_SEED_IDS.proposed, 1, {
        id: PREVIEW_SEED_IDS.proposedDraft,
        source: 'editor',
        createdAt: stamp(29),
        data: { ...structuredClone(ftmEnglishStarter), title: 'Feed the Monster (proposed by AI)' },
      }),
      status: 'pending',
      appId,
      name: 'English – proposed by AI',
      langCode: 'en',
    },
  )

  const wordGarden = legacyApp('40000000-0000-4000-8000-000000000002', 'Word Garden (legacy)', WORD_GARDEN_SCHEMA, WORD_GARDEN_PROBLEMS, stamp(20))
  db.apps.push(wordGarden)
  db.appContents.push({
    id: PREVIEW_SEED_IDS.wordGardenContent,
    appId: wordGarden.id,
    name: 'English – the big tree',
    langCode: 'en',
    schemaVersion: '1.4.0',
    data: { tree: { word: 'tree', child: { word: 'leaf' } } },
    createdAt: stamp(20),
    updatedAt: stamp(29),
    createdBy: MOCK_EMAILS.user,
    updatedBy: MOCK_EMAILS.user,
    // Edited by the previous release after this one last wrote it (contract §8.3.4; A6).
    previousReleaseEdit: true,
  })
}
