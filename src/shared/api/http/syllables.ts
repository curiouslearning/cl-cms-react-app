import type { SyllablesApi } from '../CmsApi'
import { array } from './decode'
import { syllable } from './dto'
import { usage } from './schemaDto'
import { fileForm, versioned } from './graphemes'
import type { Transport } from './transport'

const path = (id: string) => `/api/syllables/${encodeURIComponent(id)}`

/** Syllables (library contract §4: `/api/syllables`). Audio is `PUT`/`DELETE …/audio`; the address is the authenticated `GET`. */
export function httpSyllables(transport: Transport, baseUrl: string): SyllablesApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/syllables', array(syllable), { query: { language: languageCode } }),
    get: (id) => transport.request('GET', path(id), syllable),
    create: (input) => transport.request('POST', '/api/syllables', syllable, { body: { languageCode: input.languageCode, text: input.text } }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), syllable, { body: patch.text === undefined ? {} : { text: patch.text } }),
    remove: (id) => transport.send('DELETE', path(id)),
    usages: (id) => transport.request('GET', `${path(id)}/usages`, array(usage)),
    uploadAudio: (id, file, note) => transport.request('PUT', `${path(id)}/audio`, syllable, { form: fileForm(file, note) }),
    removeAudio: (id) => transport.send('DELETE', `${path(id)}/audio`),
    audioUrl: (id, version) => versioned(`${baseUrl}${path(id)}/audio`, version),
  }
}
