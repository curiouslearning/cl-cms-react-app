import type { GraphemesApi } from '../CmsApi'
import { array } from './decode'
import { grapheme, sound } from './dto'
import { usage } from './schemaDto'
import type { Transport } from './transport'

const path = (id: string) => `/api/graphemes/${encodeURIComponent(id)}`
const soundPath = (id: string, soundId: string) => `${path(id)}/sounds/${encodeURIComponent(soundId)}`

/** A multipart body with the contract's single field, `file`. */
export function fileForm(file: File, note?: string): FormData {
  const form = new FormData()
  // Git Issue 39: a recording's note, before the file as the API reads fields in order.
  if (note !== undefined) form.append('note', note)
  form.append('file', file, file.name)
  return form
}

/** `?v=…` so a replaced file isn't served from the browser cache (research R4); the server ignores it. */
export const versioned = (url: string, version?: string) => (version ? `${url}?v=${encodeURIComponent(version)}` : url)

/**
 * Graphemes and their sounds (contract v1: `/api/graphemes`). File addresses are the authenticated GET routes, which
 * the browser loads with the session cookie, like content icons.
 */
export function httpGraphemes(transport: Transport, baseUrl: string): GraphemesApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/graphemes', array(grapheme), { query: { language: languageCode } }),
    get: (id) => transport.request('GET', path(id), grapheme),
    create: (input) =>
      transport.request('POST', '/api/graphemes', grapheme, {
        body: { languageCode: input.languageCode, text: input.text, ...(input.notes === undefined ? {} : { notes: input.notes }) },
      }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), grapheme, {
        body: { ...(patch.text === undefined ? {} : { text: patch.text }), ...(patch.notes === undefined ? {} : { notes: patch.notes }) },
      }),
    remove: (id) => transport.send('DELETE', path(id)),
    uploadImage: (id, file) => transport.request('PUT', `${path(id)}/image`, grapheme, { form: fileForm(file) }),
    removeImage: (id) => transport.send('DELETE', `${path(id)}/image`),
    imageUrl: (id, version) => versioned(`${baseUrl}${path(id)}/image`, version),
    addSound: (id, phonemeId) => transport.request('POST', `${path(id)}/sounds`, sound, { body: { phonemeId } }),
    updateSound: (id, soundId, patch) =>
      transport.request('PATCH', soundPath(id, soundId), sound, {
        body: {
          ...(patch.phonemeId === undefined ? {} : { phonemeId: patch.phonemeId }),
          ...(patch.sortOrder === undefined ? {} : { sortOrder: patch.sortOrder }),
        },
      }),
    removeSound: (id, soundId) => transport.send('DELETE', soundPath(id, soundId)),
    uploadSoundAudio: (id, soundId, file, note) =>
      transport.request('PUT', `${soundPath(id, soundId)}/audio`, sound, { form: fileForm(file, note) }),
    removeSoundAudio: (id, soundId) => transport.send('DELETE', `${soundPath(id, soundId)}/audio`),
    usages: (id) => transport.request('GET', `${path(id)}/usages`, array(usage)),
    soundUsages: (id, soundId) => transport.request('GET', `${soundPath(id, soundId)}/usages`, array(usage)),
    soundAudioUrl: (id, soundId, version) => versioned(`${baseUrl}${soundPath(id, soundId)}/audio`, version),
  }
}
