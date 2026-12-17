import { REFERENCE_KINDS } from '@/shared/api'

import { contentFlags, KIND_NAMES, launchBlocked } from './contentFlags'

const base = { schemaOutdated: false, referencesOutdated: false, previousReleaseEdit: false, publicStatus: 'served' } as const

describe('content flags (spec 013, US6; contract v5 §9, §6.6)', () => {
  it('names each flag, the public status first', () => {
    expect(contentFlags(base)).toEqual([])
    expect(contentFlags({ schemaOutdated: true, referencesOutdated: true, previousReleaseEdit: true, publicStatus: 'missing-version' }).map((f) => f.label)).toEqual([
      'Not published: no version for the active schema',
      'Schema outdated',
      'References outdated',
      'Edited by the previous release',
    ])
    expect(contentFlags({ ...base, publicStatus: 'not-resolved' }).map((f) => f.label)).toEqual(['Not published: references never resolved'])
    expect(contentFlags({ ...base, publicStatus: 'legacy' }).map((f) => f.label)).toEqual(['Legacy document'])
  })

  it('blocks Launch only when the app would get a 409', () => {
    expect(launchBlocked('served')).toBeNull()
    expect(launchBlocked('legacy')).toBeNull()
    expect(launchBlocked('missing-version')).toMatch(/no version for the active schema version/)
    expect(launchBlocked('not-resolved')).toMatch(/never resolved/)
  })

  it('names every reference kind in words, syllables and sentences included (Git Issue 114)', () => {
    expect(REFERENCE_KINDS.map((kind) => KIND_NAMES[kind])).toEqual(['Grapheme', 'Word', 'Sound', 'Syllable', 'Sentence'])
  })
})
