import type { PhonemesApi } from '../CmsApi'
import { array } from './decode'
import { phoneme } from './dto'
import type { Transport } from './transport'

const path = (id: string) => `/api/phonemes/${encodeURIComponent(id)}`

/** Phonemes (contract v1: `/api/phonemes`). The PATCH answer is read as the updated phoneme, like the other PATCHes. */
export function httpPhonemes(transport: Transport): PhonemesApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/phonemes', array(phoneme), { query: { language: languageCode } }),
    create: (input) =>
      transport.request('POST', '/api/phonemes', phoneme, {
        body: { languageCode: input.languageCode, label: input.label, ...(input.ipa === undefined ? {} : { ipa: input.ipa }) },
      }),
    update: (id, patch) =>
      transport.request('PATCH', path(id), phoneme, {
        body: { ...(patch.label === undefined ? {} : { label: patch.label }), ...(patch.ipa === undefined ? {} : { ipa: patch.ipa }) },
      }),
    remove: (id) => transport.send('DELETE', path(id)),
  }
}
