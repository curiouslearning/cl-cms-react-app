import type { SentencesApi } from '../CmsApi'
import { array } from './decode'
import { sentence } from './dto'
import { usage } from './schemaDto'
import { fileForm, versioned } from './graphemes'
import type { Transport } from './transport'

const path = (id: string) => `/api/sentences/${encodeURIComponent(id)}`

/** Sentences (library contract §5: `/api/sentences`). `gloss` is sent only when given; `null` or `""` clears it. */
export function httpSentences(transport: Transport, baseUrl: string): SentencesApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/sentences', array(sentence), { query: { language: languageCode } }),
    get: (id) => transport.request('GET', path(id), sentence),
    create: (input) =>
      transport.request('POST', '/api/sentences', sentence, {
        body: { languageCode: input.languageCode, text: input.text, ...(input.gloss === undefined ? {} : { gloss: input.gloss }) },
      }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), sentence, {
        body: {
          ...(patch.text === undefined ? {} : { text: patch.text }),
          ...(patch.gloss === undefined ? {} : { gloss: patch.gloss }),
        },
      }),
    remove: (id) => transport.send('DELETE', path(id)),
    usages: (id) => transport.request('GET', `${path(id)}/usages`, array(usage)),
    uploadAudio: (id, file, note) => transport.request('PUT', `${path(id)}/audio`, sentence, { form: fileForm(file, note) }),
    removeAudio: (id) => transport.send('DELETE', `${path(id)}/audio`),
    audioUrl: (id, version) => versioned(`${baseUrl}${path(id)}/audio`, version),
  }
}
