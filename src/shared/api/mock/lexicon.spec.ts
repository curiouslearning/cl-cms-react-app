import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'
import { seedIds } from './seed'

const user = () => createMockApi({ signedInAs: 'user' })
const file = (type: string, bytes = 3, name = 'f') => new File(['x'.repeat(bytes)], name, { type })
const MB5 = 5 * 1024 * 1024

async function status(promise: Promise<unknown>): Promise<number | null> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error.status
    throw error
  }
  throw new Error('expected a rejection')
}

describe('mock API: graphemes (spec 007, contract v1)', () => {
  it('seeds English a–z, each with one sound whose phoneme has an IPA-like label (`c` → `/k/`), no files', async () => {
    const { api } = user()
    const graphemes = await api.graphemes.list('en')
    expect(graphemes.map((g) => g.text)).toEqual([...'abcdefghijklmnopqrstuvwxyz'])
    for (const g of graphemes) {
      expect(g).toMatchObject({ languageCode: 'en', notes: '', hasImage: false })
      expect(g.sounds).toEqual([
        { id: expect.any(String), graphemeId: g.id, phoneme: { id: expect.any(String), label: expect.stringMatching(/^\/.+\/$/), ipa: expect.any(String) }, hasAudio: false, sortOrder: 0, publicAudioUrl: null },
      ])
    }
    expect(graphemes.find((g) => g.text === 'c')?.sounds[0]?.phoneme).toMatchObject({ label: '/k/', ipa: 'k' })
    expect(await api.graphemes.list('sw')).toEqual([])
  })

  it('lists only the language asked for, sorted by text, and needs a language (400)', async () => {
    const { api } = user()
    await api.graphemes.create({ languageCode: 'sw', text: 'ng' })
    await api.graphemes.create({ languageCode: 'sw', text: 'a' })
    expect((await api.graphemes.list('sw')).map((g) => g.text)).toEqual(['a', 'ng'])
    expect(await status(api.graphemes.list(''))).toBe(400)
  })

  it('lists nothing for an unknown language, as the real API does (T035)', async () => {
    const { api } = user()
    expect(await api.graphemes.list('xx')).toEqual([])
    expect(await api.phonemes.list('xx')).toEqual([])
    expect(await api.words.list('xx')).toEqual([])
    expect(await status(api.phonemes.list(''))).toBe(400)
    expect(await status(api.words.list(''))).toBe(400)
  })

  it('creates, reads, updates and deletes a grapheme', async () => {
    const { api } = user()
    const created = await api.graphemes.create({ languageCode: 'en', text: ' sh ', notes: 'digraph' })
    expect(created).toMatchObject({ languageCode: 'en', text: 'sh', notes: 'digraph', hasImage: false, sounds: [] })
    expect(await api.graphemes.get(created.id)).toEqual(created)
    const updated = await api.graphemes.update(created.id, { notes: 'as in ship' })
    expect(updated).toMatchObject({ text: 'sh', notes: 'as in ship' })
    await api.graphemes.remove(created.id)
    expect(await status(api.graphemes.get(created.id))).toBe(404)
  })

  it('refuses an empty text or an unknown language (400) and a duplicate text (409)', async () => {
    const { api } = user()
    expect(await status(api.graphemes.create({ languageCode: 'en', text: '  ' }))).toBe(400)
    expect(await status(api.graphemes.create({ languageCode: 'xx', text: 'a' }))).toBe(400)
    expect(await status(api.graphemes.create({ languageCode: 'en', text: 'c' }))).toBe(409)
    expect(await status(api.graphemes.update(seedIds.grapheme('c'), { text: 'a' }))).toBe(409)
  })

  it('refuses to delete a grapheme whose sound a word uses (409)', async () => {
    const { api } = user()
    // "d" is in "dog" only; "c" is also referenced by contents (spec 013), which is checked first.
    await expect(api.graphemes.remove(seedIds.grapheme('d'))).rejects.toThrow('used by 1 word (dog)')
    expect(await status(api.graphemes.remove(seedIds.grapheme('d')))).toBe(409)
    await expect(api.graphemes.remove(seedIds.grapheme('z'))).resolves.toBeUndefined()
  })

  it('stores, replaces and removes an image, checking its type (415) and size (413)', async () => {
    const { api } = user()
    const id = seedIds.grapheme('a')
    const withImage = await api.graphemes.uploadImage(id, file('image/png'))
    expect(withImage.hasImage).toBe(true)
    expect(api.graphemes.imageUrl(id)).toMatch(/^data:image\/png;base64,/)
    await api.graphemes.uploadImage(id, file('image/webp'))
    expect(api.graphemes.imageUrl(id, 'v2')).toMatch(/^data:image\/webp;base64,/)
    expect(await status(api.graphemes.uploadImage(id, file('image/gif')))).toBe(415)
    expect(await status(api.graphemes.uploadImage(id, file('image/png', MB5 + 1)))).toBe(413)
    await api.graphemes.removeImage(id)
    expect((await api.graphemes.get(id)).hasImage).toBe(false)
    expect(await status(api.graphemes.removeImage(id))).toBe(404)
  })

  it('refuses changes from contributors (403)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect((await api.graphemes.list('en')).length).toBe(26)
    expect(await status(api.graphemes.create({ languageCode: 'en', text: 'sh' }))).toBe(403)
    expect(await status(api.words.remove(seedIds.word('cat')))).toBe(403)
  })
})

describe('mock API: sounds', () => {
  it('adds a sound for a phoneme of the same language, refusing duplicates (409) and other languages (400)', async () => {
    const { api } = user()
    const s = await api.phonemes.create({ languageCode: 'en', label: '/ʃ/', ipa: 'ʃ' })
    const sound = await api.graphemes.addSound(seedIds.grapheme('c'), s.id)
    expect(sound).toEqual({ id: expect.any(String), graphemeId: seedIds.grapheme('c'), phoneme: { id: s.id, label: '/ʃ/', ipa: 'ʃ' }, hasAudio: false, sortOrder: 1, publicAudioUrl: null })
    expect((await api.graphemes.get(seedIds.grapheme('c'))).sounds.map((x) => x.phoneme.label)).toEqual(['/k/', '/ʃ/'])
    expect(await status(api.graphemes.addSound(seedIds.grapheme('c'), s.id))).toBe(409)
    const swahili = await api.phonemes.create({ languageCode: 'sw', label: 'ng' })
    expect(await status(api.graphemes.addSound(seedIds.grapheme('c'), swahili.id))).toBe(400)
  })

  it('updates the phoneme or order of a sound', async () => {
    const { api } = user()
    const k = await api.phonemes.create({ languageCode: 'en', label: '/θ/' })
    const updated = await api.graphemes.updateSound(seedIds.grapheme('c'), seedIds.sound('c'), { phonemeId: k.id, sortOrder: 3 })
    expect(updated).toMatchObject({ phoneme: { label: '/θ/' }, sortOrder: 3 })
  })

  it('removes a sound no word uses and refuses one that a word uses (409)', async () => {
    const { api } = user()
    expect(await status(api.graphemes.removeSound(seedIds.grapheme('c'), seedIds.sound('c')))).toBe(409)
    await api.graphemes.removeSound(seedIds.grapheme('z'), seedIds.sound('z'))
    expect((await api.graphemes.get(seedIds.grapheme('z'))).sounds).toEqual([])
    expect(await status(api.graphemes.removeSound(seedIds.grapheme('a'), seedIds.sound('z')))).toBe(404)
  })

  it('stores and removes a sound’s audio, checking its type (415) and size (413)', async () => {
    const { api } = user()
    const [g, s] = [seedIds.grapheme('a'), seedIds.sound('a')]
    await api.graphemes.uploadSoundAudio(g, s, file('audio/mpeg'))
    expect((await api.graphemes.get(g)).sounds[0]?.hasAudio).toBe(true)
    expect(api.graphemes.soundAudioUrl(g, s, '1')).toMatch(/^data:audio\/mpeg;base64,/)
    expect(await status(api.graphemes.uploadSoundAudio(g, s, file('audio/flac')))).toBe(415)
    expect(await status(api.graphemes.uploadSoundAudio(g, s, file('audio/wav', MB5 + 1)))).toBe(413)
    await api.graphemes.removeSoundAudio(g, s)
    expect((await api.graphemes.get(g)).sounds[0]?.hasAudio).toBe(false)
  })

  it('gives a sound with audio its public audio link, on the configured API base (spec 009, research R4)', async () => {
    const { api } = createMockApi({ signedInAs: 'user', apiBaseUrl: 'https://api.example.org' })
    const [g, s] = [seedIds.grapheme('a'), seedIds.sound('a')]
    expect((await api.graphemes.get(g)).sounds[0]?.publicAudioUrl).toBeNull()
    const link = `https://api.example.org/api/public/graphemes/${g}/sounds/${s}/audio`
    expect((await api.graphemes.uploadSoundAudio(g, s, file('audio/mpeg'))).publicAudioUrl).toBe(link)
    expect((await api.graphemes.list('en'))[0]?.sounds[0]?.publicAudioUrl).toBe(link)
    // Words carry their segments' sounds with the link too.
    expect((await api.words.get(seedIds.word('cat'))).segments[1]?.sound.publicAudioUrl).toBe(link)
    await api.graphemes.removeSoundAudio(g, s)
    expect((await api.graphemes.get(g)).sounds[0]?.publicAudioUrl).toBeNull()
  })
})

describe('mock API: audio aliases (contract update)', () => {
  it.each([
    ['audio/x-wav', 'audio/wav'],
    ['audio/wave', 'audio/wav'],
    ['audio/vnd.wave', 'audio/wav'],
    ['video/webm', 'audio/webm'],
    ['audio/mp3', 'audio/mpeg'],
  ])('accepts %s audio and stores it as %s', async (alias, canonical) => {
    const { api, controls } = user()
    await api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), file(alias))
    expect(controls.db.sounds.find((s) => s.id === seedIds.sound('a'))?.audio?.type).toBe(canonical)
    expect(api.graphemes.soundAudioUrl(seedIds.grapheme('a'), seedIds.sound('a'))).toMatch(new RegExp(`^data:${canonical};base64,`))
    await api.words.uploadAudio(seedIds.word('cat'), file(alias))
    expect(controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio?.type).toBe(canonical)
  })

  it('still refuses video/webm as an image (415)', async () => {
    const { api } = user()
    expect(await status(api.graphemes.uploadImage(seedIds.grapheme('a'), file('video/webm')))).toBe(415)
  })
})

describe('mock API: phonemes', () => {
  it('lists, creates, updates and deletes phonemes, sorted by label', async () => {
    const { api } = user()
    expect((await api.phonemes.list('en')).map((p) => p.label).slice(0, 3)).toEqual(['/a/', '/b/', '/d/'])
    const sh = await api.phonemes.create({ languageCode: 'en', label: ' /ʃ/ ', ipa: ' ʃ ' })
    expect(sh).toEqual({ id: expect.any(String), languageCode: 'en', label: '/ʃ/', ipa: 'ʃ' })
    expect(await api.phonemes.create({ languageCode: 'en', label: '/x/' })).toMatchObject({ ipa: null })
    expect(await api.phonemes.update(sh.id, { ipa: null })).toMatchObject({ label: '/ʃ/', ipa: null })
    await api.phonemes.remove(sh.id)
    expect((await api.phonemes.list('en')).some((p) => p.id === sh.id)).toBe(false)
  })

  it('refuses a duplicate label (409), an empty label (400) and deleting a phoneme a sound uses (409)', async () => {
    const { api } = user()
    expect(await status(api.phonemes.create({ languageCode: 'en', label: '/a/' }))).toBe(409)
    expect(await status(api.phonemes.create({ languageCode: 'en', label: ' ' }))).toBe(400)
    expect(await status(api.phonemes.remove(seedIds.phoneme('a')))).toBe(409)
  })
})

describe('mock API: words', () => {
  it('seeds cat, dog and map with their letter segments', async () => {
    const { api } = user()
    const words = await api.words.list('en')
    expect(words.map((w) => w.text)).toEqual(['cat', 'dog', 'map'])
    expect(words[0]?.segments.map((s) => [s.position, s.sound.graphemeText, s.sound.phoneme.label])).toEqual([
      [0, 'c', '/k/'],
      [1, 'a', '/a/'],
      [2, 't', '/t/'],
    ])
    expect(words[0]).toMatchObject({ languageCode: 'en', hasAudio: false })
  })

  it('gives words a gloss and tags (library contract §6): absent defaults, trimmed, a PATCH replaces tags, "" clears the gloss', async () => {
    const { api } = user()
    const plain = await api.words.create({ languageCode: 'en', text: 'hmm', segments: [] })
    expect(plain).toMatchObject({ gloss: null, tags: [] })
    const word = await api.words.create({ languageCode: 'en', text: 'bat', segments: [], gloss: ' a flying mammal ', tags: [' animal ', 'night'] })
    expect(word).toMatchObject({ gloss: 'a flying mammal', tags: ['animal', 'night'] })
    expect(await api.words.update(word.id, { tags: ['sport'] })).toMatchObject({ gloss: 'a flying mammal', tags: ['sport'] })
    expect(await api.words.update(word.id, { gloss: '' })).toMatchObject({ gloss: null, tags: ['sport'] })
    expect(await api.words.get(word.id)).toMatchObject({ gloss: null, tags: ['sport'] })
  })

  it('refuses a gloss over 500 characters, more than 20 tags, an empty or 41-character tag and duplicate tags (400)', async () => {
    const { api } = user()
    const base = { languageCode: 'en', segments: [] as string[] }
    expect(await status(api.words.create({ ...base, text: 'a1', gloss: 'x'.repeat(501) }))).toBe(400)
    expect(await status(api.words.create({ ...base, text: 'a2', tags: Array.from({ length: 21 }, (_, i) => `t${String(i)}`) }))).toBe(400)
    expect(await status(api.words.create({ ...base, text: 'a3', tags: [' '] }))).toBe(400)
    expect(await status(api.words.create({ ...base, text: 'a4', tags: ['x'.repeat(41)] }))).toBe(400)
    expect(await status(api.words.create({ ...base, text: 'a5', tags: ['a', ' a'] }))).toBe(400)
    expect(await status(api.words.update(seedIds.word('cat'), { gloss: 'x'.repeat(501) }))).toBe(400)
  })

  it('creates a word with ordered segments, updates its text and segments, and deletes it', async () => {
    const { api } = user()
    const word = await api.words.create({ languageCode: 'en', text: 'bat', segments: ['b', 'a', 't'].map(seedIds.sound) })
    expect(word.segments.map((s) => s.sound.graphemeText).join('')).toBe('bat')
    const updated = await api.words.update(word.id, { text: 'tab', segments: ['t', 'a', 'b'].map(seedIds.sound) })
    expect(updated.text).toBe('tab')
    expect(updated.segments.map((s) => s.sound.graphemeText)).toEqual(['t', 'a', 'b'])
    const renamed = await api.words.update(word.id, { text: 'tabs' })
    expect(renamed.segments).toHaveLength(3)
    await api.words.remove(word.id)
    expect(await status(api.words.get(word.id))).toBe(404)
  })

  it('allows a word without segments and refuses a duplicate (409), an empty text (400) and a sound of another language (400)', async () => {
    const { api } = user()
    expect((await api.words.create({ languageCode: 'en', text: 'hmm', segments: [] })).segments).toEqual([])
    expect(await status(api.words.create({ languageCode: 'en', text: 'cat', segments: [] }))).toBe(409)
    expect(await status(api.words.create({ languageCode: 'en', text: ' ', segments: [] }))).toBe(400)
    expect(await status(api.words.create({ languageCode: 'sw', text: 'paka', segments: [seedIds.sound('p')] }))).toBe(400)
    expect(await status(api.words.create({ languageCode: 'en', text: 'x', segments: ['nope'] }))).toBe(400)
  })

  it('stores and removes a word’s audio', async () => {
    const { api } = user()
    const id = seedIds.word('dog')
    await api.words.uploadAudio(id, file('audio/ogg'))
    expect((await api.words.get(id)).hasAudio).toBe(true)
    expect(api.words.audioUrl(id)).toMatch(/^data:audio\/ogg;base64,/)
    expect(await status(api.words.uploadAudio(id, file('video/mp4')))).toBe(415)
    await api.words.removeAudio(id)
    expect((await api.words.get(id)).hasAudio).toBe(false)
  })

  it('gives a word with audio its public audio link, resolved against the CMS origin by default (spec 009)', async () => {
    const { api } = user()
    const id = seedIds.word('dog')
    expect((await api.words.get(id)).publicAudioUrl).toBeNull()
    await api.words.uploadAudio(id, file('audio/ogg'))
    expect((await api.words.list('en')).find((w) => w.id === id)?.publicAudioUrl).toBe(
      `${window.location.origin}/api/public/words/${id}/audio`,
    )
  })
})

describe('mock API: a language with graphemes, phonemes or words', () => {
  it('cannot be deleted (409)', async () => {
    const { api } = user()
    await api.phonemes.create({ languageCode: 'zu', label: 'a' })
    expect(await status(api.languages.remove('zu'))).toBe(409)
    await expect(api.languages.remove('zu')).rejects.toThrow('has 1 phoneme')
  })
})
