import { draftDescription, draftLine, draftOrigin, proposedMark, sourceWords, versionStateWords } from './drafts'

const E = 'editor@curiouslearning.org'
const version = { draftStatus: null, reviewedBy: null, live: true, served: true } as const

describe('drafts in words (Git Issue 120)', () => {
  it('names a pending draft by its revision, who wrote it and how, and that the app is not served it (Git Issue 55, review)', () => {
    const draft = { schemaVersion: '1.0.0', schemaRevision: 2, createdBy: E }
    expect(draftLine({ ...draft, source: 'editor' })).toBe(`Draft for 1.0.0 (revision 2), written by an AI client with ${E}’s token. The app is not served it until an editor accepts it.`)
    expect(draftLine({ ...draft, source: 'generated' })).toBe(`Draft for 1.0.0 (revision 2), generated from another language’s version by ${E}. The app is not served it until an editor accepts it.`)
    // An older API sends no source: the line names the person only.
    expect(draftLine({ ...draft, source: null })).toBe(`Draft for 1.0.0 (revision 2), written by ${E}. The app is not served it until an editor accepts it.`)
  })

  it('marks a proposed document in the contents table by how its draft was written (review)', () => {
    expect(proposedMark('editor')).toBe('Proposed by an AI client, waiting for review')
    expect(proposedMark('generated')).toBe('Generated from another language’s version, waiting for review')
    expect(proposedMark(null)).toBe('Proposed, waiting for review')
  })

  it('says where a draft came from: generated from another language’s version, else an AI client (Git Issue 55, review)', () => {
    const pending = { ...version, live: false, served: false, draftStatus: 'pending' } as const
    expect(draftOrigin({ source: 'generated' })).toBe('generated from another language’s version')
    expect(draftOrigin({ source: 'editor' })).toBe('written by an AI client')
    expect(draftDescription({ ...pending, source: 'generated' })).toBe('A draft generated from another language’s version (draft, waiting for review): never served to the app.')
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
    expect(sourceWords('generated')).toBe('generated from another language’s version')
  })
})
