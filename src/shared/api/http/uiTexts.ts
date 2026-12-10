import type { UiTextsApi } from '../CmsApi'
import type { UiText, UiTextAudit, UiTextImport } from '../types'
import { array, boolean, nullable, number, object, oneOf, string, type Decoder } from './decode'
import { fileForm, versioned } from './graphemes'
import type { Transport } from './transport'

const uiText: Decoder<UiText> = object({
  id: string,
  key: string,
  uiKey: string,
  languageCode: string,
  text: string,
  sourceText: nullable(string),
  state: nullable(oneOf(['draft', 'outOfDate', 'approved'])),
  approvedAt: nullable(string),
  approvedBy: nullable(string),
  hasAudio: boolean,
  createdAt: string,
  updatedAt: string,
})

const keyed = object({ uiKey: string, text: string })

const uiTextImport: Decoder<UiTextImport> = object({
  languageCode: string,
  total: number,
  added: array(keyed),
  changed: array(object({ uiKey: string, from: string, to: string })),
  unchanged: number,
  notInFile: array(keyed),
  applied: boolean,
})

const uiTextAudit: Decoder<UiTextAudit> = object({
  sourceLanguage: string,
  total: number,
  languages: array(
    object({
      languageCode: string,
      displayName: string,
      counts: object({ missing: number, draft: number, outOfDate: number, approved: number }),
      keys: object({ missing: array(string), draft: array(string), outOfDate: array(string) }),
    }),
  ),
})

const path = (id: string) => `/api/ui-texts/${encodeURIComponent(id)}`

/** UI text of the parent app (Git Issue #43, `/api/ui-texts`): texts are sent exactly as typed, spaces included. */
export function httpUiTexts(transport: Transport, baseUrl: string): UiTextsApi {
  return {
    list: (languageCode) => transport.request('GET', '/api/ui-texts', array(uiText), { query: { language: languageCode } }),
    create: (input) => transport.request('POST', '/api/ui-texts', uiText, { body: { languageCode: input.languageCode, uiKey: input.uiKey, text: input.text } }),
    update: (id, patch) => transport.request('PATCH', path(id), uiText, { body: patch.text === undefined ? {} : { text: patch.text } }),
    remove: (id) => transport.send('DELETE', path(id)),
    uploadAudio: (id, file) => transport.request('PUT', `${path(id)}/audio`, uiText, { form: fileForm(file) }),
    removeAudio: (id) => transport.send('DELETE', `${path(id)}/audio`),
    audioUrl: (id, version) => versioned(`${baseUrl}${path(id)}/audio`, version),
    previewImport: (strings) => transport.request('POST', '/api/ui-texts/import/preview', uiTextImport, { body: { strings } }),
    importStrings: (strings) => transport.request('POST', '/api/ui-texts/import', uiTextImport, { body: { strings } }),
    approve: (id) => transport.request('POST', `${path(id)}/approval`, uiText),
    audit: () => transport.request('GET', '/api/ui-texts/audit', uiTextAudit),
    // Read as text, not decoded: the file keeps the API's order and formatting exactly (JSON.parse would move keys
    // that look like numbers to the front).
    exportFile: async (languageCode) => ({
      fileName: `${languageCode}.json`,
      text: await transport.text('GET', '/api/ui-texts/export', { query: { language: languageCode } }),
    }),
  }
}
