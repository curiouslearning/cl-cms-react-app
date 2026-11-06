import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

const editor = () => createMockApi({ signedInAs: 'user' })
const file = (type: string, bytes = 3) => new File(['x'.repeat(bytes)], 'f', { type })

async function status(promise: Promise<unknown>): Promise<number | null> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error.status
    throw error
  }
  throw new Error('expected a rejection')
}

describe('mock API: syllables (library contract §4)', () => {
  it('seeds English syllables, lists a language sorted by text, needs a language (400) and lists nothing for an unknown one', async () => {
    const { api } = editor()
    expect((await api.syllables.list('en')).map((s) => s.text)).toEqual(['ca', 'do', 'ma'])
    expect(await api.syllables.list('sw')).toEqual([])
    expect(await api.syllables.list('xx')).toEqual([])
    expect(await status(api.syllables.list(''))).toBe(400)
  })

  it('creates (trimmed, with a stable key), reads, renames keeping the key, and deletes', async () => {
    const { api } = editor()
    const created = await api.syllables.create({ languageCode: 'sw', text: ' ki ' })
    expect(created).toMatchObject({ languageCode: 'sw', text: 'ki', key: 'sw.syllable.ki', hasAudio: false })
    expect(await api.syllables.get(created.id)).toEqual(created)
    expect(await api.syllables.update(created.id, { text: 'ka' })).toMatchObject({ text: 'ka', key: 'sw.syllable.ki' })
    await api.syllables.remove(created.id)
    expect(await status(api.syllables.get(created.id))).toBe(404)
  })

  it('refuses a blank or over-long text, an unknown language (400) and a duplicate (409)', async () => {
    const { api } = editor()
    expect(await status(api.syllables.create({ languageCode: 'en', text: ' ' }))).toBe(400)
    expect(await status(api.syllables.create({ languageCode: 'en', text: 'x'.repeat(101) }))).toBe(400)
    expect(await status(api.syllables.create({ languageCode: 'xx', text: 'ki' }))).toBe(400)
    expect(await status(api.syllables.create({ languageCode: 'en', text: 'ca' }))).toBe(409)
    const other = await api.syllables.create({ languageCode: 'en', text: 'ki' })
    expect(await status(api.syllables.update(other.id, { text: 'ca' }))).toBe(409)
  })

  it('keeps one audio file: upload, replace, remove (also when none); bad types and sizes are refused (415, 413)', async () => {
    const { api } = editor()
    const [first] = await api.syllables.list('en')
    if (!first) throw new Error('no seed')
    expect(await api.syllables.uploadAudio(first.id, file('audio/mpeg'))).toMatchObject({ hasAudio: true })
    expect(api.syllables.audioUrl(first.id)).toMatch(/^data:audio\/mpeg/)
    expect(await status(api.syllables.uploadAudio(first.id, file('image/png')))).toBe(415)
    expect(await status(api.syllables.uploadAudio(first.id, file('audio/mpeg', 5 * 1024 * 1024 + 1)))).toBe(413)
    await api.syllables.removeAudio(first.id)
    await api.syllables.removeAudio(first.id)
    expect((await api.syllables.get(first.id)).hasAudio).toBe(false)
  })

  it('has no usages (a content cannot reference a syllable yet), 404 for an unknown id', async () => {
    const { api } = editor()
    const [first] = await api.syllables.list('en')
    expect(await api.syllables.usages(first?.id ?? '')).toEqual([])
    expect(await status(api.syllables.usages('nope'))).toBe(404)
  })

  it('answers 403 to contributors on every write', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const [first] = await api.syllables.list('en')
    expect(await status(api.syllables.create({ languageCode: 'en', text: 'zz' }))).toBe(403)
    expect(await status(api.syllables.update(first?.id ?? '', { text: 'zz' }))).toBe(403)
    expect(await status(api.syllables.remove(first?.id ?? ''))).toBe(403)
    expect(await status(api.syllables.uploadAudio(first?.id ?? '', file('audio/mpeg')))).toBe(403)
    expect(await status(api.syllables.removeAudio(first?.id ?? ''))).toBe(403)
  })
})

describe('mock API: sentences (library contract §5)', () => {
  it('seeds English sentences with and without a gloss', async () => {
    const { api } = editor()
    const list = await api.sentences.list('en')
    expect(list.map((s) => [s.text, s.gloss])).toEqual([
      ['The cat sat.', 'A short sentence about a cat.'],
      ['Where is the dog?', null],
    ])
    expect(list[0]?.key).toBe('en.sentence.the-cat-sat')
  })

  it('creates with an optional gloss (trimmed), edits it, and null or "" clears it', async () => {
    const { api } = editor()
    const created = await api.sentences.create({ languageCode: 'sw', text: 'Habari', gloss: ' Hello ' })
    expect(created).toMatchObject({ text: 'Habari', gloss: 'Hello' })
    expect(await api.sentences.update(created.id, { gloss: null })).toMatchObject({ gloss: null })
    expect(await api.sentences.update(created.id, { gloss: 'Hi' })).toMatchObject({ gloss: 'Hi' })
    expect(await api.sentences.update(created.id, { gloss: '' })).toMatchObject({ gloss: null })
    expect(await api.sentences.update(created.id, { text: 'Hujambo' })).toMatchObject({ text: 'Hujambo', key: 'sw.sentence.habari' })
  })

  it('refuses a text over 500, a gloss over 500 (400) and a duplicate (409); deletes; keeps audio', async () => {
    const { api } = editor()
    expect(await status(api.sentences.create({ languageCode: 'en', text: 'x'.repeat(501) }))).toBe(400)
    expect(await status(api.sentences.create({ languageCode: 'en', text: 'ok', gloss: 'x'.repeat(501) }))).toBe(400)
    expect(await status(api.sentences.create({ languageCode: 'en', text: 'The cat sat.' }))).toBe(409)
    const created = await api.sentences.create({ languageCode: 'en', text: 'New one' })
    expect(await api.sentences.uploadAudio(created.id, file('audio/wav'))).toMatchObject({ hasAudio: true })
    await api.sentences.removeAudio(created.id)
    await api.sentences.remove(created.id)
    expect(await status(api.sentences.get(created.id))).toBe(404)
    expect(await api.sentences.usages(created.id).catch((e: unknown) => (e instanceof ApiError ? e.status : -1))).toBe(404)
  })

  it('answers 403 to contributors on writes', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect(await status(api.sentences.create({ languageCode: 'en', text: 'zz' }))).toBe(403)
  })
})
