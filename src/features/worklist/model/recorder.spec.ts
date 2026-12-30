import { checkFile } from '@/shared/lib/media'

import { recordingFormat, takeFile, whyNoMicrophone } from './recorder'

const supports =
  (...types: string[]) =>
  (type: string) =>
    types.includes(type)

describe('recording in the browser (Git Issue 41, FR-003, FR-005)', () => {
  it('records the first format the browser has that the CMS accepts', () => {
    expect(recordingFormat(supports('audio/mp4', 'audio/webm', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus'))).toBe('audio/webm;codecs=opus')
    expect(recordingFormat(supports('audio/ogg'))).toBe('audio/ogg')
  })

  it('has no format for a browser that records only MP4', () => {
    expect(recordingFormat(supports('audio/mp4'))).toBeNull()
  })

  it.each([
    ['audio/webm;codecs=opus', 'recording.webm', 'audio/webm'],
    ['audio/ogg;codecs=opus', 'recording.ogg', 'audio/ogg'],
  ])('makes a file the upload accepts from %s', (format, name, type) => {
    const file = takeFile([new Blob(['ab']), new Blob(['c'])], format)
    expect(file).toMatchObject({ name, type, size: 3 })
    expect(checkFile(file, 'audio')).toBeNull()
  })

  it.each([
    ['NotAllowedError', /not allowed to use the microphone/],
    ['SecurityError', /not allowed to use the microphone/],
    ['NotFoundError', /No microphone was found/],
    ['NotReadableError', /in use by another program/],
    ['AbortError', /in use by another program/],
    ['TypeError', /could not be used/],
  ])('says in words what %s means, and that a file can be chosen', (name, words) => {
    const reason = whyNoMicrophone(new DOMException('raw', name))
    expect(reason).toMatch(words)
    expect(reason).toMatch(/choose a file/)
    expect(reason).not.toContain('raw')
  })
})
