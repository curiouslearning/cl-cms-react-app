import type { WordsApi } from '../CmsApi'
import { array } from './decode'
import { word } from './dto'
import { fileForm, versioned } from './graphemes'
import type { Transport } from './transport'

const path = (id: string) => `/api/words/${encodeURIComponent(id)}`

/** Words (contract v1: `/api/words`). Segments are sent as sound ids, in order; a PATCH with segments replaces them all. */
export function httpWords(transport: Transport, baseUrl: string): WordsApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/words', array(word), { query: { language: languageCode } }),
    get: (id) => transport.request('GET', path(id), word),
    create: (input) =>
      transport.request('POST', '/api/words', word, {
        body: { languageCode: input.languageCode, text: input.text, segments: [...input.segments] },
      }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), word, {
        body: {
          ...(patch.text === undefined ? {} : { text: patch.text }),
          ...(patch.segments === undefined ? {} : { segments: [...patch.segments] }),
        },
      }),
    remove: (id) => transport.send('DELETE', path(id)),
    // The answer's body is not read: the contract gives it only as "same semantics as image" (research R5).
    uploadAudio: (id, file) => transport.send('PUT', `${path(id)}/audio`, { form: fileForm(file) }),
    removeAudio: (id) => transport.send('DELETE', `${path(id)}/audio`),
    audioUrl: (id, version) => versioned(`${baseUrl}${path(id)}/audio`, version),
  }
}
