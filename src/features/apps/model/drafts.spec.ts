import { draftDescription, draftLine, draftOrigin, sourceWords, versionStateWords } from './drafts'

const E = 'editor@curiouslearning.org'
const version = { draftStatus: null, reviewedBy: null, live: true, served: true } as const

describe('drafts in words (Git Issue 120)', () => {
  it('names a pending draft by its revision, who wrote it and that the app is not served it, without assuming an AI client (Git Issue 55)', () => {
    expect(draftLine({ schemaVersion: '1.0.0', schemaRevision: 2, createdBy: E })).toBe(
      `Draft for 1.0.0 (revision 2), written by ${E}. The app is not served it until an editor accepts it.`,
    )
  })

  it('says where a draft came from: generated from the library, else an AI client (Git Issue 55)', () => {
    const pending = { ...version, live: false, served: false, draftStatus: 'pending' } as const
    expect(draftOrigin({ source: 'generated' })).toBe('generated from the library')
    expect(draftOrigin({ source: 'editor' })).toBe('written by an AI client')
    expect(draftDescription({ ...pending, source: 'generated' })).toBe('A draft generated from the library (draft, waiting for review): never served to the app.')
    expect(draftDescription({ ...pending, source: 'editor' })).toBe('An AI client’s draft (draft, waiting for review): never served to the app.')
  })

  it('names each draft status, and a version a person saved by live, served or superseded', () => {
    expect(versionStateWords(version)).toBe('served')
    expect(versionStateWords({ ...version, served: false })).toBe('live')
    expect(versionStateWords({ ...version, served: false, live: false })).toBe('superseded')
    expect(versionStateWords({ ...version, live: false, served: false, draftStatus: 'pending' })).toBe('draft, waiting for review')
    expect(versionStateWords({ ...version, live: false, served: false, draftStatus: 'accepted', reviewedBy: E })).toBe(`draft, accepted by ${E}`)
    expect(versionStateWords({ ...version, live: false, served: false, draftStatus: 'discarded', reviewedBy: E })).toBe(`draft, discarded by ${E}`)
    expect(versionStateWords({ ...version, live: false, served: false, draftStatus: 'superseded' })).toBe('draft, replaced by a newer draft')
  })

  it('says how each version was made, an accepted draft included', () => {
    expect(sourceWords('editor')).toBe('saved by an editor')
    expect(sourceWords('re-resolve')).toBe('re-resolved')
    expect(sourceWords('adopted')).toBe('adopted from the stored document')
    expect(sourceWords('accepted')).toBe('accepted from a draft')
    // Git Issue 55: a draft filled from another language's document.
    expect(sourceWords('generated')).toBe('generated from the library')
  })
})
