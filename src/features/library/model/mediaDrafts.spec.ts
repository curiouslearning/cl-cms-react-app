import type { AudioVersion, MediaDraft, SoundView } from '@/shared/api'

import { draftWhat, inSoundOrder, versionWhat, versionWhats } from './mediaDrafts'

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

describe('versionWhat (Git Issue 39)', () => {
  const version = (soundId: string | null): AudioVersion => ({ id: 'v', assetId: 'a', assetType: 'grapheme', soundId, version: 2, current: false, contentType: 'audio/mpeg', bytes: 1, note: null, uploadedAt: null, uploadedBy: null, review: { state: 'notReviewed', reviewedAt: null, changedSince: false }, fileUrl: '/x' })
  const sounds: SoundView[] = [{ id: 's1', graphemeId: 'a', graphemeText: 'c', phoneme: { id: 'p1', label: '/k/', ipa: null }, hasAudio: true, audioUrl: null, sortOrder: 0 }]

  it("numbers a recording, and names a letter's sound", () => {
    expect(versionWhat(version(null), [])).toBe('Version 2')
    expect(versionWhat(version('s1'), sounds)).toBe('Sound /k/, version 2')
    expect(versionWhat(version('gone'), sounds)).toBe('A removed sound, version 2')
  })

  it("follows the order of the letter's sounds, a removed sound's last; without sounds, the order given", () => {
    const [k] = sounds
    if (!k) throw new Error('No sound')
    const given = [version('gone'), version('s1'), { ...version('s2'), version: 1 }, { ...version('s1'), version: 1 }]
    const order = (list: readonly AudioVersion[]) => list.map((v) => `${v.soundId ?? '-'} ${String(v.version)}`)
    expect(order(inSoundOrder(given, [{ ...k, id: 's2' }, k]))).toEqual(['s2 1', 's1 2', 's1 1', 'gone 2'])
    expect(order(inSoundOrder(given, []))).toEqual(order(given))
  })

  it('numbers the ones that read the same', () => {
    expect(versionWhats([version('s1'), version('gone'), { ...version('gone'), version: 1 }, version('gone too')], sounds)).toEqual([
      'Sound /k/, version 2',
      'A removed sound, version 2 (1 of 2)',
      'A removed sound, version 1',
      'A removed sound, version 2 (2 of 2)',
    ])
  })
})
