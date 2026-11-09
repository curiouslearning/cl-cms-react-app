import type { LanguagesApi } from '../CmsApi'
import { array } from './decode'
import { language, languageWithCounts, seedResult } from './dto'
import type { Transport } from './transport'

const path = (code: string) => `/api/languages/${encodeURIComponent(code)}`

/** Languages (contract: `/api/languages`). Both lists read the same collection (http-mapping.md, mismatch 6). */
export function httpLanguages(transport: Transport): LanguagesApi {
  return {
    list: (query) => {
      const status = query?.status
      // No filter, or an empty one, asks for every language (an empty `?status=` would be a 400).
      const url = status && status.length > 0 ? `/api/languages?status=${status.map(encodeURIComponent).join(',')}` : '/api/languages'
      return transport.request('GET', url, array(language))
    },
    listWithCounts: () => transport.request('GET', '/api/languages', array(languageWithCounts)),
    // The API's body schemas are strict (an unknown key is a 400): send exactly these keys, never `status`.
    create: (input) =>
      transport.send('POST', '/api/languages', {
        body: {
          code: input.code,
          displayName: input.displayName,
          displayNameNative: input.displayNameNative,
          description: input.description,
          script: input.script,
          direction: input.direction,
        },
      }),
    update: (code, input) =>
      transport.send('PATCH', path(code), {
        body: {
          displayName: input.displayName,
          displayNameNative: input.displayNameNative,
          description: input.description,
          script: input.script,
          direction: input.direction,
        },
      }),
    setStatus: (code, status) => transport.request('POST', `${path(code)}/status`, language, { body: { status } }),
    seedFromTemplate: (code) => transport.request('POST', `${path(code)}/seed-from-template`, seedResult),
    remove: (code) => transport.send('DELETE', path(code)),
  }
}
