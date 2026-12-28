import type { MediaDraft, SoundView } from '@/shared/api'

import { draftWhat } from './mediaDrafts'

const draft = (over: Partial<MediaDraft> = {}): MediaDraft => ({
  id: 'd1',
  assetId: 'a1',
  assetType: 'word',
  field: 'audio',
  soundId: null,
  contentType: 'audio/mpeg',
  bytes: 10,
  status: 'pending',
  createdAt: '2026-12-22T10:00:00.000Z',
  createdBy: 'editor@curiouslearning.org',
  reviewedBy: null,
  reviewedAt: null,
  note: null,
  fileUrl: 'data:audio/wav;base64,',
  ...over,
})
const sound = { id: 's1', phoneme: { id: 'p1', label: '/k/', ipa: 'k' } } as SoundView

// Git Issue 83: what a media draft would change, in words.
describe('draftWhat', () => {
  it("names a picture, a recording, and the recording of one of a letter's sounds", () => {
    expect(draftWhat(draft({ field: 'image', assetType: 'grapheme' }), [])).toBe('Picture')
    expect(draftWhat(draft(), [])).toBe('Recording')
    expect(draftWhat(draft({ assetType: 'grapheme', soundId: 's1' }), [sound])).toBe('Recording of the sound /k/')
    expect(draftWhat(draft({ assetType: 'grapheme', soundId: 'gone' }), [sound])).toBe('Recording of a sound')
  })
})
