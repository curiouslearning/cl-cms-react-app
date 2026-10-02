import type { LanguagesApi } from '../CmsApi'
import { array } from './decode'
import { language, languageWithCounts } from './dto'
import type { Transport } from './transport'

const path = (code: string) => `/api/languages/${encodeURIComponent(code)}`

/** Languages (contract: `/api/languages`). Both lists read the same collection (http-mapping.md, mismatch 6). */
export function httpLanguages(transport: Transport): LanguagesApi {
  return {
    list: () => transport.request('GET', '/api/languages', array(language)),
    listWithCounts: () => transport.request('GET', '/api/languages', array(languageWithCounts)),
    create: (input) =>
      transport.send('POST', '/api/languages', {
        body: {
          code: input.code,
          displayName: input.displayName,
          displayNameNative: input.displayNameNative,
          description: input.description,
        },
      }),
    update: (code, input) =>
      transport.send('PATCH', path(code), {
        body: { displayName: input.displayName, displayNameNative: input.displayNameNative, description: input.description },
      }),
    remove: (code) => transport.send('DELETE', path(code)),
  }
}
