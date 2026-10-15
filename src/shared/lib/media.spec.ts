import { acceptFor, checkFile, MAX_MEDIA_BYTES, playAudio } from './media'

const file = (type: string, bytes = 3) => new File(['x'.repeat(bytes)], 'f', { type })

describe('media file rules (spec 007, FR-012)', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp'])('accepts a %s image', (type) => {
    expect(checkFile(file(type), 'image')).toBeNull()
  })

  it.each(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm'])('accepts %s audio', (type) => {
    expect(checkFile(file(type), 'audio')).toBeNull()
  })

  it.each(['audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'video/webm', 'audio/mp3'])('accepts audio a browser labels %s (contract alias)', (type) => {
    expect(checkFile(file(type), 'audio')).toBeNull()
  })

  it('does not accept the audio aliases as images', () => {
    expect(checkFile(file('video/webm'), 'image')).toBe('"f" is not a PNG, JPEG or WebP image.')
  })

  it('refuses another type, naming the accepted ones', () => {
    expect(checkFile(file('image/gif'), 'image')).toBe('"f" is not a PNG, JPEG or WebP image.')
    expect(checkFile(file('audio/flac'), 'audio')).toBe('"f" is not an MP3, WAV, OGG or WebM audio file.')
    expect(checkFile(file('image/png'), 'audio')).toBe('"f" is not an MP3, WAV, OGG or WebM audio file.')
  })

  it('refuses a file over 5 MB and accepts exactly 5 MB', () => {
    expect(MAX_MEDIA_BYTES).toBe(5 * 1024 * 1024)
    expect(checkFile(file('image/png', MAX_MEDIA_BYTES), 'image')).toBeNull()
    expect(checkFile(file('audio/mpeg', MAX_MEDIA_BYTES + 1), 'audio')).toBe('"f" is larger than 5 MB.')
  })

  it('lists the accepted types for the file picker', () => {
    expect(acceptFor('image')).toBe('image/png,image/jpeg,image/webp')
    expect(acceptFor('audio')).toBe('audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/x-wav,audio/wave,audio/vnd.wave,video/webm,audio/mp3')
  })
})

describe('playAudio', () => {
  afterEach(() => jest.restoreAllMocks())

  it('plays the address with an audio element', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    await playAudio('data:audio/mpeg;base64,AA==')
    expect(play).toHaveBeenCalledTimes(1)
    expect(play.mock.contexts[0]).toHaveProperty('src', 'data:audio/mpeg;base64,AA==')
  })

  it('rejects when the browser cannot play it', async () => {
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('no source', 'NotSupportedError'))
    await expect(playAudio('/x.mp3')).rejects.toThrow('no source')
  })
})
