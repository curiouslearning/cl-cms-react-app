import type { WordsApi } from '../CmsApi'
import { array } from './decode'
import { word } from './dto'
import { usage } from './schemaDto'
import { fileForm, versioned } from './graphemes'
import type { Transport } from './transport'

const path = (id: string) => `/api/words/${encodeURIComponent(id)}`

/** Words (contract v1: `/api/words`). Segments are sent as sound ids, in order; a PATCH with segments (or tags) replaces them all; `gloss` and `tags` are sent only when given and `""` clears a gloss. */
export function httpWords(transport: Transport, baseUrl: string): WordsApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/words', array(word), { query: { language: languageCode } }),
    get: (id) => transport.request('GET', path(id), word),
    create: (input) =>
      transport.request('POST', '/api/words', word, {
        body: {
          languageCode: input.languageCode,
          text: input.text,
          segments: [...input.segments],
          ...(input.gloss === undefined ? {} : { gloss: input.gloss }),
          ...(input.tags === undefined ? {} : { tags: [...input.tags] }),
        },
      }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), word, {
        body: {
          ...(patch.text === undefined ? {} : { text: patch.text }),
          ...(patch.segments === undefined ? {} : { segments: [...patch.segments] }),
          ...(patch.gloss === undefined ? {} : { gloss: patch.gloss }),
          ...(patch.tags === undefined ? {} : { tags: [...patch.tags] }),
        },
      }),
    remove: (id) => transport.send('DELETE', path(id)),
    uploadAudio: (id, file, note) => transport.request('PUT', `${path(id)}/audio`, word, { form: fileForm(file, note) }),
    removeAudio: (id) => transport.send('DELETE', `${path(id)}/audio`),
    audioUrl: (id, version) => versioned(`${baseUrl}${path(id)}/audio`, version),
    usages: (id) => transport.request('GET', `${path(id)}/usages`, array(usage)),
  }
}
